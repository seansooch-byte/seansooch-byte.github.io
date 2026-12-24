// Lesson 2: The nephron and diuretics. The kit (/lab/kit/kit.js) runs the page; this file is the
// pictures and the Clinical values and Explore freely tabs. The teaching model is model.js (untouched by
// the pictures) and the nephron drawing is nephron.js, both on the Lab's illustration library
// (lab/kit/art/).
//
// Expected behaviour of the pictures:
//   - Step 1: the nephron in its cortex and medulla, and a coronal kidney section with a zoom box on one
//     lobe, fanning to the nephron. Step 2: the renal corpuscle close up: a wide afferent arteriole in,
//     a narrower efferent out, capillary loops inside Bowman's capsule, red cells and proteins kept in the
//     blood while water and Na+ cross into Bowman's space and on into the tube. Step 3: three columns
//     with a magnifier on the sliver left as urine. Step 4: a row of proximal tubule cells (kidney.js
//     tubuleCellRow): Na+ goes through the apical carrier and the basolateral pump to the capillary,
//     then water follows between and through the cells.
//   - Steps 5 to 10 light one segment (the rest dim) and grow its arrows, which run from its wall to the
//     capillary or vasa recta. Earlier arrows stay, faded.
//   - Steps 11 to 17 and both reference tabs draw nephron.js nephron(): every arrow sized by the model,
//     Na+ riding the tube and leaving along each arrow, the urine cup and the blood volume cylinder.
//     The drug steps morph from normal to the drug over dashed outlines of the normal arrows, bars and
//     level, draw the block on the drug's target protein, and name what moved on the picture.
//   - No hex colours: every colour is a P entry from lab/kit/art/core.js.
import { lesson } from '/lab/kit/kit.js';
import { C, f, clamp, lerp, ease as EASE, span, svg, text, lines, readout, esc } from '/lab/kit/draw.js';
import { P as ART, mix, sampleAlong, tube, offsetPath, arrowFixed, magnifier, chevron } from '/lab/kit/art/core.js';
import { kidneySection, tubuleCellRow } from '/lab/kit/art/kidney.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import { steroid, peptide, drug as drugGlyph } from '/lab/kit/art/molecules.js';
import { axes, curve } from '/lab/kit/art/chart.js';
import { run, calibrate, NO_DRUG, DRUGS, P, CAL, MODEL_NOTES } from './model.js';
import * as N from './nephron.js';

const ease = EASE.out, easeIO = EASE.inOut;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const fmt = (x, d = 0) => Number.isFinite(x) ? x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : 'n/a';
const H = 404;                  // height of every full-nephron picture
let cv = null, BASE = null, BV = null;   // reference data, the model with no drug, and its picture sizes

/* ---------- Words: which way a value moved ---------- */
// The same rule as the Clinical values tab: a 2 % relative change counts as a change.
const dir = (now, was) => { const tol = Math.max(Math.abs(was) * .02, 1e-6); return Math.abs(now - was) < tol ? 'same' : now > was ? 'up' : 'down'; };
const WORD = { up: 'more', down: 'less', same: 'about the same' };

/* ---------- Pictures that need the data file ---------- */
const missing = () => svg('This picture could not be drawn because the lesson data did not load.',
  text(240, 150, 'This picture needs the lesson data,', 'sm', 'middle') + text(240, 176, 'which did not load.', 'sm') + text(240, 214, 'Reload the page to try again.', 'sm b'), { h: 260 });
const needData = fn => (...a) => (BASE ? fn(...a) : missing());
const blueArrow = (a, b) => arrowFixed(a, b, { col: C.blue, w: 3, head: { l: 9, w: 5.5 } });

/* ---------- Step 1: the nephron, and where it sits in the kidney ---------- */
const meetPicture = needData(() => {
  let b = N.base();
  const k = kidneySection({ x: 426, y: 100, s: .8, key: 'nd-k' });
  const [zx, zy] = k.at['cortex-lateral'] || k.at.cortex, z = 7;
  b += `<path d="M${f(zx - z)} ${f(zy - z)} L${N.OX + N.GEOM.W} ${N.OY} M${f(zx - z)} ${f(zy + z)} L${N.OX + N.GEOM.W} ${N.OY + N.GEOM.H}" stroke="${C.muted}" stroke-width="1.1" stroke-dasharray="4 3"/>`;
  b += k.svg + `<rect x="${f(zx - z)}" y="${f(zy - z)}" width="${2 * z}" height="${2 * z}" fill="none" stroke="${C.ink}" stroke-width="1.5"/>`;
  b += text(410, 222, 'one kidney', 'sm b');
  b += N.tag('filter', 'sm b', 66, 238, 'end', [N.AT.glomerulus[0] - 4, N.AT.glomerulus[1] + 10]);
  b += N.tag('one long,', 'sm b', 104, 300, 'end', [N.AT.desc[0], 330], { lines: [['folded tube', 'sm b']] });
  b += arrowFixed([324, 386], [350, 386], { col: C.ink, w: 2.5 }) + text(356, 368, 'urine out,', 'sm b', 'start') + text(356, 390, 'to the bladder', 'xs', 'start');
  return svg('One nephron in a slice of kidney: the cortex above, the medulla below, shading darker as it gets saltier. At top left the filter, a ball of capillary loops inside a cup, is fed by a wide arteriole and drained by a narrower one. One long tube leaves it, winds, runs down into the medulla in a hairpin loop, climbs back up, touches its own filter, winds again and joins a collecting duct shared with other nephrons, which runs down and carries urine out towards the bladder. Thin capillaries from the filter\'s outgoing arteriole run beside the tube. At right, a kidney cut in half shows its outer cortex, cone-shaped pyramids of medulla, and the pelvis and ureter; a small box on one lobe is drawn out to the nephron.', b, { h: H });
});

/* ---------- Step 2: the filter, close up (moving) ---------- */
const CAP = { x: 214, y: 186, r: 132 };
// A Catmull-Rom curve through points, as a polyline (the tuft's single track, so cells can ride it).
function smoothPts(pts, n = 8) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function track(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum.at(-1);
  return s => {
    const d = clamp(s, 0, 1) * total;
    let j = 0;
    while (j < cum.length - 2 && cum[j + 1] < d) j++;
    const k = (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1), a = pts[j], b = pts[j + 1];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0])];
  };
}
// The tuft: the wide afferent arteriole (top left) splits into four lobes; in each, a capillary runs out
// and back in folds round a stalk of mesangium; they join again in the narrower efferent arteriole (bottom
// left). Each lobe is one track from arteriole to arteriole, so blood cells can ride it.
const HILUM = { in: [118, 158], out: [118, 216], hub: [128, 187] };
const AFF = [[0, 146], [56, 149], [96, 150]], EFF = [[96, 226], [56, 228], [0, 228]];
// a lobe in its own frame: u along its axis (share of its length), v across it (share of its half width)
const LOOP = [[.3, -.75], [.52, -1.04], [.76, -1.02], [.93, -.74], [.88, -.36], [.7, -.32], [.52, -.3], [.45, 0], [.54, .3], [.74, .32], [.94, .3], [1.04, .62], [.92, 1], [.68, 1.02], [.44, .96], [.28, .6]];
const LOBES = [[-66, 103, 26, [1, 1.7]], [63, 98, 26, [1.06, -1.2]], [-23, 150, 28, [1.02, -1.15]], [21, 152, 28, [1.04, -1.1]]].map(([deg, len, w, body]) => {
  const a = deg * Math.PI / 180, at = ([u, v]) => [HILUM.hub[0] + u * len * Math.cos(a) - v * w * Math.sin(a), HILUM.hub[1] + u * len * Math.sin(a) + v * w * Math.cos(a)];
  const loop = smoothPts([HILUM.in, ...LOOP.map(at), HILUM.out]);
  return { loop, track: track(smoothPts([...AFF, HILUM.in, ...LOOP.map(at), HILUM.out, ...EFF])), stalk: [HILUM.hub, ...loop.slice(8, -8)], body: at(body), deg };
});
const pd = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('');
const AFF_D = pd(smoothPts([...AFF, HILUM.in])), EFF_D = pd(smoothPts([HILUM.out, ...EFF]));
const frac = x => x - Math.floor(x);
const PROTEIN = { base: mix(ART.protein.base, ART.ui.muted, .25), line: ART.protein.line };
function filterPicture(t) {
  const C_ = ART.capillary, rose = c => mix(c, ART.oxy.base, .2), pl = { ...ART.plasma, base: rose(ART.plasma.base), lo: rose(ART.plasma.lo || ART.plasma.base) };
  let b = '';
  // Bowman's capsule: the parietal wall round Bowman's space, open at the vascular pole (left) only where the
  // arterioles pass and at the urinary pole (right) into the proximal tubule.
  const gap = a => [CAP.x + CAP.r * Math.cos(a), CAP.y + CAP.r * Math.sin(a)];
  const a0 = Math.PI + .43, a1 = Math.PI - .41, v0 = Math.PI - .2, v1 = Math.PI + .13, u0 = .14, u1 = -.14;
  const arcD = (from, to) => { const p = gap(from), q = gap(to); return `M${f(p[0])} ${f(p[1])} A${CAP.r} ${CAP.r} 0 0 1 ${f(q[0])} ${f(q[1])}`; };
  const [pu1, pu0] = [gap(u1), gap(u0)];
  const ptTop = pu1[1], ptBot = pu0[1];
  b += part('filtrate', `<circle cx="${CAP.x}" cy="${CAP.y}" r="${CAP.r}" fill="${ART.space.filtrate}"/><rect x="${f(pu1[0] - 6)}" y="${f(ptTop)}" width="${f(474 - pu1[0] + 6)}" height="${f(ptBot - ptTop)}" fill="${ART.space.filtrate}"/>`);
  const wall = ART.tubuleThin, ptw = ART.tubulePt;
  const capWall = d => `<path d="${d}" fill="none" stroke="${wall.line}" stroke-width="8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${wall.base}" stroke-width="5" stroke-linecap="round"/>`;
  b += capWall(arcD(a0, u1 + 2 * Math.PI)) + capWall(arcD(u0, a1)) + capWall(arcD(v0, v1));
  // the proximal tubule leaving to the right: a thicker wall with a brush border
  for (const y of [ptTop - 3, ptBot + 3]) b += `<path d="M${f(pu1[0] - 2)} ${f(y)} H474" stroke="${ptw.line}" stroke-width="10"/><path d="M${f(pu1[0] - 2)} ${f(y)} H474" stroke="${ptw.base}" stroke-width="7"/>`;
  b += `<path d="M${f(pu1[0] + 6)} ${f(ptTop + 3.5)} H474 M${f(pu1[0] + 6)} ${f(ptBot - 3.5)} H474" stroke="${ptw.lo}" stroke-width="4" stroke-dasharray=".9 1.6" class="ax-d2"/>`;
  // the arterioles (wide in, narrow out) and the capillary loops between them
  const art = (d, w) => tube(d, { wall: 'artery', lumen: pl, w, lumenW: w - 8, highlight: false }).svg;
  const lobes = LOBES.map(({ loop }, i) => {
    const d = pd(loop), stroke = (col, w) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
    // podocyte foot processes: small bumps along the capillary's outer face (the cup's inner layer)
    const feet = sampleAlong(d, 64).slice(7, -7).map(([x, y, a]) => {
      const r = a * Math.PI / 180, px = x + Math.sin(r) * 9.6, py = y - Math.cos(r) * 9.6;
      return `<ellipse cx="${f(px)}" cy="${f(py)}" rx="2.5" ry="1.8" transform="rotate(${f(a)} ${f(px)} ${f(py)})" fill="${ART.cytoplasm.base}" stroke="${ART.cytoplasm.line}" stroke-width=".9"/>`;
    }).join('');
    return `<path d="${pd(LOBES[i].stalk)}Z" fill="${mix(ART.capillary.base, ART.capillary.line, .35)}"/><g class="ax-d2">${feet}</g>` + stroke(C_.line, 18) + stroke(C_.base, 15.6) + stroke(pl.base, 11.5)
      + `<path d="${offsetPath(d, -3.6, 90)}" fill="none" stroke="${ART.ui.white}" stroke-opacity=".4" stroke-width="1.4" class="ax-d2"/>`;
  }).join('');
  // the arterioles open into the loops: one lumen, with no wall across it
  const open = (a, b, w) => `<path d="M${a[0]} ${a[1]} L${b[0]} ${b[1]}" stroke="${pl.base}" stroke-width="${w}" stroke-linecap="round"/>`;
  // podocyte bodies, each with its nucleus, sitting on the tuft in Bowman's space
  const podo = LOBES.map(({ body: [x, y], deg }) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${deg + 40})"><path d="M-13 7 C-10 0 -8 -8 0 -8 C8 -8 10 0 13 7 C8 5 5 4 3 9 C1 5 -1 5 -3 9 C-5 4 -8 5 -13 7 Z" fill="${ART.cytoplasm.base}" stroke="${ART.cytoplasm.line}" stroke-width="1.1" stroke-linejoin="round"/><ellipse cx="0" cy="-2" rx="4" ry="3.2" fill="${ART.nucleus.base}" stroke="${ART.nucleus.line}" stroke-width=".9"/></g>`).join('');
  b += part('glomerulus', art(AFF_D, 30) + art(EFF_D, 16) + lobes + open([100, 151], [119, 158], 13) + open([104, 223], [118, 216], 8) + `<g class="ax-d2">${podo}</g>`);
  // blood cells and proteins ride the capillaries and stay in the blood
  let cells = '';
  for (let i = 0; i < 12; i++) { const [x, y, a] = LOBES[i % 4].track(frac(t + i / 12)); cells += rbcMark(x, y, { rx: 5.4, ry: 4.1, angle: a * 180 / Math.PI }); }
  for (let i = 0; i < 8; i++) { const [x, y] = LOBES[(i + 2) % 4].track(frac(t + i / 8 + .05)); cells += `<circle cx="${f(x)}" cy="${f(y)}" r="3.6" fill="${PROTEIN.base}" stroke="${PROTEIN.line}" stroke-width="1.1"/>`; }
  b += cells;
  b += chevron(28, 147, 0, 7, ART.artery.line, .9) + chevron(26, 228, 180, 5, ART.artery.line, .9);
  // water and Na+ pass out of the capillaries into Bowman's space, then flow round it into the tube
  let fl = '';
  const n = 16, rIn = CAP.r - 22;
  for (let i = 0; i < n; i++) {
    const p = frac(t * 2 + i / n), from = LOBES[i % 4].track(.4 + .16 * frac(i * .618 + .2));
    const th0 = Math.atan2(from[1] - CAP.y, from[0] - CAP.x);
    let x, y;
    if (p < .2) { const k = p / .2, rr = Math.hypot(from[0] - CAP.x, from[1] - CAP.y); const r = lerp(rr + 12, rIn, k); x = CAP.x + r * Math.cos(th0); y = CAP.y + r * Math.sin(th0); }
    else if (p < .72) { const k = (p - .2) / .52, th = lerp(th0, 0, k); x = CAP.x + rIn * Math.cos(th); y = CAP.y + rIn * Math.sin(th); }
    else { const k = (p - .72) / .28; x = lerp(CAP.x + rIn, 470, k); y = CAP.y; }
    fl += i % 3 === 1 ? N.saltIcon(x, y, true) : N.dropIcon(x, y, true);
  }
  b += part('filtrate', fl);
  b += text(8, 122, 'blood in', 'sm b', 'start') + text(8, 266, 'blood out', 'sm b', 'start');
  b += text(CAP.x, 36, 'the filter: glomerulus', 'sm b');
  b += text(410, 228, 'filtrate:', 'sm b') + text(410, 250, 'water and salt', 'xs') + text(410, 270, 'into the tube', 'xs');
  b += text(CAP.x, 346, 'blood cells and proteins', 'sm b') + text(CAP.x, 368, 'stay in the blood', 'sm b');
  return b;
}
const part = (name, body) => `<g data-part="${name}">${body}</g>`;

/* ---------- Step 3: almost all of it goes back (moving) ---------- */
function backPicture(t) {
  const top = 54, bottom = 276, Hc = bottom - top, wcol = 110;
  const urineH = Math.max(2, Hc * BASE.waterOut / 100), back = 100 - BASE.waterOut;
  const grad = (id, a, b2) => `<linearGradient id="ax-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b2}"/></linearGradient>`;
  let b = `<defs>${grad('ndf', ART.space.filtrate, mix(ART.space.filtrate, ART.pelvis.lo, .5))}${grad('ndb', ART.oxy.hi, ART.oxy.base)}${grad('ndu', mix(ART.space.filtrate, ART.pelvis.lo, .4), ART.pelvis.lo)}</defs>`;
  const cols = [
    { x: 22, a: 'filtered', b: 'each day', fill: 'url(#ax-ndf)', line: ART.pelvis.line, h: Hc * ease(span(t, 0, .25)) },
    { x: 185, a: 'taken back', b: 'into the blood', fill: 'url(#ax-ndb)', line: ART.oxy.line, h: (Hc - urineH) * ease(span(t, .3, .8)), part: 'reabsorption' },
    { x: 348, a: 'left as', b: 'urine', fill: 'url(#ax-ndu)', line: ART.pelvis.line, h: urineH * span(t, .82, .9) },
  ];
  const col = (c, h, x = c.x, w = wcol) => { const r = Math.min(6, h / 2), y = bottom - h; return `<path d="M${x} ${bottom} V${f(y + r)} Q${x} ${f(y)} ${x + r} ${f(y)} H${x + w - r} Q${x + w} ${f(y)} ${x + w} ${f(y + r)} V${bottom} Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.5"/>`; };
  // the target height, faint, so the reader sees where each column is heading
  b += `<path d="M22 ${top} h${wcol}" stroke="${C.rule}" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  for (const c of cols) {
    const bar = c.h > .3 ? col(c, c.h) : '';
    b += c.part ? part(c.part, bar) : bar;
    b += text(c.x + wcol / 2, bottom + 26, c.a, 'sm b') + text(c.x + wcol / 2, bottom + 48, c.b, 'sm');
  }
  b += `<path d="M14 ${bottom + .5} H466" stroke="${C.ink}" stroke-width="1.5"/>`;
  const a2 = span(t, .55, .8);
  b += `<g opacity="${f(a2)}"><path d="M110 ${top - 8} C140 ${top - 40} 196 ${top - 40} 226 ${f(top - 10)}" fill="none" stroke="${C.blue}" stroke-width="3" stroke-linecap="round"/>${arrowFixed([222, top - 14], [230, top - 4], { col: C.blue, w: 3, head: { l: 9, w: 5.5 } })}${text(170, top - 36, `about ${Math.round(back)} % back`, 'sm b blue')}</g>`;
  // the sliver, magnified
  const a = span(t, .86, 1), cx = 403;
  if (a > 0) {
    const k = 12, h = urineH * k, by = 190, body = `<rect x="${cx - 60}" y="${f(by - h)}" width="120" height="${f(h)}" fill="url(#ax-ndu)" stroke="${ART.pelvis.line}" stroke-width="1.5"/><path d="M${cx - 60} ${by} H${cx + 60}" stroke="${C.ink}" stroke-width="1.5"/>`;
    b += `<g opacity="${f(a)}">${magnifier({ from: { x: cx, y: bottom - 2, r: 9 }, to: { x: cx, y: 160, r: 54 }, body, id: 'ax-ndlens' }).svg}`
      + text(cx, 92, 'only a sliver', 'sm b') + text(cx, f(by - h - 12), `about ${Math.max(1, Math.round(BASE.waterOut))} %`, 'xs b on-white') + '</g>';
  }
  return b;
}

/* ---------- Step 4: water follows salt (moving) ---------- */
// Lumen on the left, three cuboidal proximal tubule cells (about as deep as they are tall), a strip of
// interstitium, then a peritubular capillary drawn about half a cell wide, as it is. Every particle ends
// in its own seat in the capillary, so the last frame is a tidy still: salt and water now in the blood.
const ROW = { x: 150, y: 50, w: 158, h: 264 };
const CAPL = { x0: 340, x1: 412, wall: 5 };
function osmosisPicture(t) {
  const row = tubuleCellRow({ x: ROW.x, y: ROW.y, w: ROW.w, h: ROW.h, n: 3, segment: 'pct', facing: 'left', ions: false, capillary: false, phase: t, key: 'nd-osm',
    apical: ['nhe3'], basolateral: ['nak'], parts: { nhe3: 'carrier', nak: 'pump' } });
  const A = row.at, y0 = ROW.y, y1 = ROW.y + ROW.h, cellH = ROW.h / 3;
  const bx = ROW.x + ROW.w, lx0 = CAPL.x0 + CAPL.wall, lx1 = CAPL.x1 - CAPL.wall, Cw = ART.capillary;
  let b = `<rect x="14" y="${y0}" width="${ROW.x - 14 + 4}" height="${ROW.h}" fill="${ART.space.filtrate}"/>`
    + `<rect x="${bx - 2}" y="${y0}" width="${466 - bx + 2}" height="${ROW.h}" fill="${ART.space.ecf}"/>`;
  b += row.svg;
  b += `<path d="M14 ${y0} H${ROW.x + 4} M14 ${y1} H${ROW.x + 4}" stroke="${ART.tubulePt.line}" stroke-width="1.1" stroke-dasharray="4 4"/>`;
  // the capillary: plasma lumen between two thin walls, cut at the top and bottom of the picture
  const seats = [];
  for (let r = 0; r < 10; r++) for (let c = 0; c < 2; c++) seats.push([lx0 + (c ? 46 : 16) + (r % 2 ? 4 : 0), y0 + 14 + r * 26.2]);
  const RBC_SEATS = [2, 9, 17], SALT_SEATS = [0, 5, 6, 11, 12, 15, 19], DROP_SEATS = [1, 3, 4, 7, 8, 10, 13, 14, 16, 18];
  b += part('capillary', `<rect x="${lx0}" y="${y0}" width="${lx1 - lx0}" height="${ROW.h}" fill="${ART.plasma.base}"/>`
    + RBC_SEATS.map(i => rbcMark(seats[i][0], seats[i][1], { rx: 7, ry: 6 })).join('')
    + [CAPL.x0, lx1].map(x => `<rect x="${x}" y="${y0}" width="${CAPL.wall}" height="${ROW.h}" fill="${Cw.base}" stroke="${Cw.line}" stroke-width="1.1"/>`).join('')
    + [[CAPL.x0, 120], [lx1, 236]].map(([x, y]) => `<ellipse cx="${x + CAPL.wall / 2}" cy="${y}" rx="${CAPL.wall / 2 + 1.5}" ry="11" fill="${Cw.lo}" stroke="${Cw.line}" stroke-width=".9"/>`).join(''));
  const ap = i => A[`nhe3-${i}`], bl = i => A[`nak-${i}`];
  const junY = [1, 2].map(i => y0 + i * cellH), aV = A.apical[0], bV = A.basolateral[0];
  // Na+: lumen, through the apical carrier, across the cell, out through the basolateral pump, into the blood
  const SALT_START = [[44, 74], [110, 96], [70, 150], [124, 188], [36, 214], [96, 262], [58, 300]];
  // across the cell it passes above or below the nucleus, never over it
  const nucX = A.nucleus[0], saltRoute = (p, i) => { const c = i % 3, q = ap(c), r = bl(c), lane = q[1] + (i % 2 ? 27 : -27); return [p, [q[0] - 14, q[1]], [q[0] + 14, q[1]], [nucX, lane], [r[0] - 16, r[1]], [r[0] + 14, r[1]], seats[SALT_SEATS[i]]]; };
  // water: lumen, between the cells (across the tight junction) or straight through a cell, into the blood
  const DROP_START = [[30, 66], [92, 80], [56, 120], [128, 132], [26, 172], [104, 214], [62, 236], [132, 256], [40, 286], [100, 298]];
  const dropRoute = (p, i) => {
    const between = i % 3 !== 2, y = between ? junY[i % 2] : y0 + ((i % 2) + .5) * cellH + 24;
    return [p, [aV - 12, y], [aV + 6, y], [bV, y], [bV + 16, y + (i % 4 - 1.5) * 5], seats[DROP_SEATS[i]]];
  };
  const along = (pts, k) => { const n = pts.length - 1, sg = Math.min(n - 1, Math.floor(k * n)), u = k * n - sg, a = pts[sg], c = pts[sg + 1]; return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u]; };
  b += part('sodium', SALT_START.map((p, i) => { const k = easeIO(span(t, .04 + i * .02, .44 + i * .02)), [x, y] = along(saltRoute(p, i), k); return N.saltIcon(x, y, true); }).join(''));
  b += part('osmosis', DROP_START.map((p, i) => { const k = easeIO(span(t, .5 + i * .012, .88 + i * .01)), [x, y] = along(dropRoute(p, i), k); return N.dropIcon(x, y, true); }).join(''));
  b += text(82, 36, 'inside the tube', 'sm b') + text(229, 36, 'tube wall cells', 'sm b') + text((CAPL.x0 + CAPL.x1) / 2, 36, 'blood', 'sm b');
  b += `<g opacity="${f(span(t, .1, .3))}">${text(240, 340, 'salt is carried across;', 'sm b amber')}</g><g opacity="${f(span(t, .55, .75))}">${text(240, 364, 'water follows on its own', 'sm b')}</g>`;
  return b;
}

/* ---------- Steps 5 to 10: along the nephron (the new arrows grow) ---------- */
// A key to the arrow colours, bottom right.
const KEY = (k = false) => {
  let s = N.saltIcon(356, 330, true) + text(368, 336, 'salt', 'xs b amber', 'start') + N.dropIcon(356, 356, true) + text(368, 362, 'water', 'xs b', 'start');
  if (k) s += `<path d="M350 386 L362 386 L356 375 Z" fill="${ART.k.base}" stroke="${ART.k.line}" stroke-width="1.1" stroke-linejoin="round"/>` + text(368, 388, 'potassium', 'xs b green', 'start');
  return s;
};
const ZONES = () => text(346, 200, 'cortex', 'xs b muted', 'start') + text(346, 232, 'medulla', 'xs b muted', 'start');
const noWater = (x, y) => N.dropIcon(x, y, true, .9) + `<path d="M${f(x - 8)} ${f(y + 8)} L${f(x + 8)} ${f(y - 8)}" stroke="${C.ink}" stroke-width="2" stroke-linecap="round"/>`;
const aldoTag = (x, y, to) => part('aldosterone', steroid({ kind: 'aldosterone', x, y, s: .55, part: false }).svg + text(352, y + 28, 'aldosterone', 'sm b', 'start')
  + `<path d="M${f(x - 14)} ${f(y)} Q${f((x + to[0]) / 2)} ${f(y - 6)} ${f(to[0] + 10)} ${f(to[1])}" fill="none" stroke="${C.ink}" stroke-width="1.5" stroke-dasharray="4 3"/>` + arrowFixed([to[0] + 16, to[1]], [to[0] + 9, to[1]], { col: C.ink, w: 1.5, head: { l: 7, w: 4 } }));
const BUILD = {
  pt: { focus: ['pt'], fresh: ['ptSalt', 'ptWater'], words: () => N.tag('proximal', 'sm b', 14, 276, 'start', [N.AT['proximal-straight'][0] - 3, 206], { lines: [['tubule', 'sm b']] })
    + text(36, 230, 'salt', 'sm b amber') + text(84, 230, 'water', 'sm b')
    + lines(348, 64, [`about ${Math.round(BASE.s.pt)} % of`, 'the salt and', 'water goes', 'back to the', 'blood'], 'xs b', 'start', 21) + KEY() },
  desc: { focus: ['desc'], fresh: ['descWater'], words: () => N.tag('loop of', 'xs b', 12, 240, 'start', [N.AT.desc[0] - 2, 254], { lines: [['Henle,', 'xs b'], ['going down', 'xs b']] })
    + lines(12, 366, ['water out,', 'salt stays in'], 'xs', 'start', 21) + ZONES() + lines(346, 252, ['saltier', 'with depth'], 'xs muted', 'start', 20) + KEY() },
  tal: { focus: ['tal'], fresh: ['talSalt'], words: () => part('carrier', N.TAL_CARRIERS.map(([x, y]) => N.carrierGlyph(x, y, { rot: 90 })).join(''))
    + N.tag('thick', 'sm b', 350, 116, 'start', [N.AT.tal[0] + 6, 150], { lines: [['ascending', 'sm b'], ['limb', 'sm b']] })
    + N.tag('salt carrier', 'xs b', 350, 252, 'start', [N.TAL_CARRIERS[2][0] + 5, N.TAL_CARRIERS[2][1]])
    + noWater(236, 300) + lines(350, 286, ['walls block', 'water'], 'xs', 'start', 20) + KEY() },
  dct: { focus: ['dct'], fresh: ['dctSalt'], words: () => N.tag('distal tubule', 'sm b', 350, 70, 'start', [N.AT.dct[0] + 26, N.AT.dct[1] + 8])
    + lines(350, 94, ['back beside', 'its own filter;', 'walls block', 'water'], 'xs', 'start', 20) + KEY() },
  'cd-salt': { focus: ['cd'], fresh: ['cdSalt', 'cdK'], words: () => N.channelGlyph(N.TARGET.ksp.at[0], 234, { rot: 90 }) + N.channelGlyph(N.TARGET.ksp.at[0], 176, { rot: 90 })
    + N.tag('collecting', 'sm b', 350, 100, 'start', [N.AT.cd[0] + 5, 112], { lines: [['duct', 'sm b']] })
    + N.tag('potassium', 'sm b green', 350, 168, 'start', [N.arrowMid('cdK')[0] + 6, 176], { lines: [['into the urine', 'xs']] })
    + aldoTag(366, 240, [N.TARGET.ksp.at[0], 234]) + KEY(true) },
  'cd-water': { focus: ['cd'], fresh: ['cdWater'], words: (t = 1) => [292, 314, 336, 358].map((y, i) => `<g opacity="${f(span(t, .1 + i * .08, .3 + i * .08))}">${N.aquaporinGlyph(N.TARGET.ksp.at[0], y, { rot: 90 })}</g>`).join('')
    + N.tag('collecting', 'sm b', 350, 100, 'start', [N.AT.cd[0] + 5, 112], { lines: [['duct', 'sm b']] })
    + part('adh', peptide({ kind: 'adh', x: 368, y: 200, s: .7, part: false }).svg + lines(350, 236, ['antidiuretic', 'hormone opens', 'water channels'], 'xs b', 'start', 21)
      + `<path d="M350 198 Q330 250 ${N.TARGET.ksp.at[0] + 12} 302" fill="none" stroke="${C.ink}" stroke-width="1.5" stroke-dasharray="4 3"/>` + arrowFixed([N.TARGET.ksp.at[0] + 16, 296], [N.TARGET.ksp.at[0] + 9, 304], { col: C.ink, w: 1.5, head: { l: 7, w: 4 } }))
    + KEY() },
};
const BUILD_ORDER = ['pt', 'desc', 'tal', 'dct', 'cd-salt', 'cd-water'];
const SEG_LABEL = {
  pt: 'The nephron with its first winding stretch, the proximal tubule, lit and the rest dimmed. Two large arrows run from its wall down to the capillary beside it: an amber salt arrow and a pale blue water arrow of about the same size. A note says about two thirds of the salt and water goes back to the blood.',
  desc: 'The nephron with the downward limb of its hairpin loop, the loop of Henle, lit. It runs down into the medulla, shaded darker as it gets saltier. A water arrow runs from it to the vasa recta, the capillary loop beside it; no salt leaves here. The proximal tubule\'s arrows are shown faded.',
  tal: 'The nephron with the thick upward limb of the loop lit. Three salt carriers sit in its wall and a large salt arrow runs from it into the salty medulla towards the vasa recta; a crossed-out water drop shows its walls block water. Earlier arrows are shown faded.',
  dct: 'The nephron with the distal tubule lit. It starts where the upward limb touches its own filter, then winds over to the collecting duct. A small salt arrow runs from it to the capillary below; its walls block water. Earlier arrows are shown faded.',
  'cd-salt': 'The nephron with the collecting duct lit: a wider duct on the right that other nephrons also drain into. Aldosterone, drawn as a small four-ring steroid, points to salt channels in its wall; a small salt arrow runs from the duct to the capillary beside it, and a green potassium arrow points from the blood side into the duct, into the urine. Earlier arrows are shown faded.',
  'cd-water': 'The collecting duct lit again as it runs down through the salty medulla. Antidiuretic hormone, drawn as a ring of beads with a short tail, points to water channels that appear in the duct wall, and a large water arrow now runs from the duct to the capillary beside it. Earlier arrows are shown faded.',
};
function segPicture(kind, t) {
  const st = BUILD[kind], i = BUILD_ORDER.indexOf(kind);
  const old = BUILD_ORDER.slice(0, i).flatMap(k => BUILD[k].fresh), grow = ease(t);
  let b = N.base({ focus: st.focus, phase: t });
  b += N.arrows(BV, old, { faded: true });
  b += N.arrows(Object.fromEntries(st.fresh.map(k => [k, BV[k] * grow])), st.fresh);
  return b + `<g opacity="${f(span(t, .3, .8))}">${st.words(t)}</g>`;
}
const segScene = kind => ({ duration: 1800, render: needData(t => svg(SEG_LABEL[kind], segPicture(kind, t), { h: H })) });

/* ---------- Step 11: the whole journey (a cycle) ---------- */
const SEG_WORDS = () => N.tag('proximal', 'xs b', 14, 250, 'start', [N.AT['proximal-straight'][0] - 3, 186], { lines: [['tubule', 'xs b']] })
  + N.tag('loop of', 'xs b', 14, 314, 'start', [N.AT.desc[0] - 4, 320], { lines: [['Henle', 'xs b']] })
  + N.tag('distal tubule', 'xs b', 352, 40, 'start', [N.AT.dct[0] + 30, N.AT.dct[1] + 10])
  + N.tag('collecting', 'xs b', 352, 100, 'start', [N.AT.cd[0] + 5, 112], { lines: [['duct', 'xs b']] })
  + N.tag('potassium', 'xs b green', 352, 170, 'start', [N.arrowMid('cdK')[0] + 6, 176]);
const whole = needData(t => {
  let b = N.base({ phase: t }) + N.arrows(BV, N.ALL) + N.urineCup() + N.saltFlow(BV.shares, t) + N.urineBars(BV);
  b += SEG_WORDS();
  return svg('The whole nephron with every arrow: big salt and water arrows from the proximal tubule to its capillary, water from the downward limb of the loop of Henle, salt from its thick upward limb, a little salt from the distal tubule, and salt and water from the collecting duct, with potassium going in. Amber dots of salt travel the tube and leave it along each arrow into the blood; almost none reach the urine cup at the end of the ureter, which holds only a short salt bar and a short water bar.', b, { h: H });
});

/* ---------- Step 12: blood volume ---------- */
const volumePicture = needData(() => {
  let b = N.nephron({ v: BV, flow: 0 });
  b += `<path d="M276 132 C312 110 340 104 372 112" fill="none" stroke="${C.blue}" stroke-width="3" stroke-linecap="round"/>` + blueArrow([366, 110], [376, 113]);
  b += lines(346, 184, ['kept salt and', 'water fill it'], 'xs b blue', 'start', 20);
  return svg('The whole nephron with all its arrows of salt and water taken back into the capillaries, a urine cup with short salt and water bars, and at top right a measuring cylinder of blood, filled to its normal level. A blue arrow runs from the capillary to the cylinder: the salt and water kept fill the blood.', b, { h: H });
});

/* ---------- Steps 13 to 17: what changes it ----------
   Each drug at the model's strongest setting. The picture holds on normal, morphs to the drug, then
   keeps cycling the salt on the changed nephron. Where clinical-values.json has a matching state, its
   model settings are the same, so all three tabs show one nephron. */
const DRUG_SET = { loop: { loop: 1 }, thiazide: { thiazide: 1 }, ksp: { ksp: 1 }, ca: { ca: 1 }, osmotic: { osmotic: 1 } };
const HOLD = .12, MORPH = .42;     // t: normal until HOLD, the change until MORPH, then a cycle on the changed nephron
const CYCLE = 1 - MORPH;
// The drug's glyph beside its target, its name and up to three words, in the medulla's clear corner.
const DRUG = {
  loop: { name: 'furosemide', glyph: [240, 214], words: [['blocks the', 'red'], ['salt carrier;', 'red'], ['medulla', 'blue'], ['loses salt', 'blue']] },
  thiazide: { name: 'thiazide', glyph: [222, 56], words: [['blocks the', 'red'], ['distal salt', 'red'], ['carrier;', 'red'], ['medulla', 'muted'], ['keeps salt', 'muted']] },
  ksp: { name: 'amiloride', glyph: [287, 290], words: [['plugs the', 'red'], ['duct\'s salt', 'red'], ['channels', 'red']] },
  ca: { name: 'acetazolamide', glyph: [70, 128], words: [['blocks the', 'red'], ['enzyme;', 'red'], ['bicarbonate', ''], ['stays in', ''], ['the tube', '']] },
  osmotic: { name: 'mannitol', words: [['stays in', ''], ['the tube;', ''], ['far more', 'blue'], ['water out', 'blue'], ['than salt', 'blue']] },
};
const DRUG_NAME = { loop: 'A loop diuretic', thiazide: 'A thiazide diuretic', ksp: 'A potassium-sparing diuretic', ca: 'Acetazolamide, a carbonic anhydrase inhibitor', osmotic: 'Mannitol, an osmotic diuretic' };
const DRUG_LABEL = {
  loop: 'blocks the salt carriers in the wall of the thick upward limb of the loop, drawn with red bars across them. Its salt arrow shrinks almost to nothing inside its dashed normal outline, the distal tubule and collecting duct arrows grow a little, and the medulla pales as it loses its salt. A stream of salt now reaches the urine cup, whose salt and water bars rise far above their dashed normal heights; the green potassium arrow grows and the blood in the cylinder falls below its dashed normal level.',
  thiazide: 'blocks the salt carrier in the wall of the distal tubule, drawn with a red bar across it. Its small salt arrow shrinks, the collecting duct takes back a little more, the urine salt and water bars rise moderately above normal, the potassium arrow grows, and the blood level dips. The medulla keeps its salt.',
  ksp: 'plugs the salt channel in the collecting duct wall, drawn with a red bar across it. Its salt arrow shrinks, the urine salt and water bars rise a little, the green potassium arrow becomes much thinner than its dashed normal outline, and the blood level dips slightly.',
  ca: 'blocks carbonic anhydrase, an enzyme on the proximal tubule\'s inner surface, drawn with a red cross. Its big salt and water arrows shrink, the thick upward limb takes back much more, so the urine bars rise only moderately; bicarbonate glyphs ride the tube into the urine, the potassium arrow grows a little and the blood level dips a little.',
  osmotic: 'Grey mannitol particles ride the whole tube and are never taken back. The water arrows from the proximal tubule and the downward limb shrink while salt changes little. In the urine cup the water bar rises well above normal, much more than the salt bar, and the blood level dips.',
};
// Directions the readout and the words agree on, straight from the model.
function changeRows(kind, m) {
  const rows = [['Salt in urine', dir(m.saltOut, BASE.saltOut)], ['Water in urine', dir(m.waterOut, BASE.waterOut)], ['Blood volume', dir(m.bv, BASE.bv)]];
  if (kind !== 'osmotic') rows.push(['Blood potassium', dir(m.k, BASE.k)], ['Blood bicarbonate', dir(m.hco3, BASE.hco3)]);
  return rows.map(([k, d]) => [k, d, d === 'same' ? 'about the same' : k.startsWith('Blood ') && k !== 'Blood volume' ? (d === 'up' ? 'higher' : 'lower') : WORD[d]]);
}
// What moved, named at the thing that moved: the potassium arrow, the urine cup and the blood level.
function changeWords(kind, m, to) {
  let w = '';
  const kd = dir(to.cdK, BV.cdK);
  if (kd !== 'same') w += N.tag(kd === 'up' ? 'more K+ out' : 'less K+ out', 'xs b green', 352, 222, 'start', [N.arrowMid('cdK')[0] + 4, 178]);
  const up = dir(m.waterOut, BASE.waterOut) === 'up';
  if (up) w += text(422, N.UB.top - 22, 'rises', 'sm b blue', 'start');
  const y0 = N.gaugeY(BV.level), y1 = N.gaugeY(to.level);
  if (y1 - y0 > 2) w += blueArrow([N.GA.x + N.GA.w + 12, y0], [N.GA.x + N.GA.w + 12, Math.max(y1, y0 + 12)]) + text(N.GA.x + N.GA.w + 20, Math.max(y1, y0 + 12) + 4, 'falls', 'sm b blue', 'start');
  return w;
}
function drugMarks(kind, a) {
  const D = DRUG[kind];
  let s = `<g data-part="block">${text(472, 186, D.name, 'sm b purple', 'end')}`;
  if (D.glyph) {
    const T = N.TARGET[kind].at;
    s += drugGlyph({ family: 'plug', x: D.glyph[0], y: D.glyph[1], s: .9, part: false }).svg + `<path d="M${f(D.glyph[0])} ${f(D.glyph[1])} L${f(T[0])} ${f(T[1])}" stroke="${ART.drug.line}" stroke-width="1.25" stroke-dasharray="3 3"/>`;
  }
  s += '</g>';
  s += D.words.map(([w, tone], i) => text(10, 238 + i * 21, w, `xs b ${tone}`, 'start')).join('');
  return `<g data-named opacity="${f(a)}">${s}</g>`;
}
function changeScene(kind) {
  return {
    duration: 9000, loop: true, loopFrom: MORPH,
    render: needData(t => {
      const m = run({ ...NO_DRUG, ...DRUG_SET[kind] }), to = N.vis(m);
      const k = easeIO(span(t, HOLD, MORPH)), v = N.lerpVis(BV, to, k);
      const phase = t / CYCLE, a = span(t, MORPH - .1, MORPH);
      const words = text(372, N.UB.top - 22, 'urine', 'sm b', 'start') + drugMarks(kind, span(t, HOLD, HOLD + .1)) + `<g data-named opacity="${f(a)}">${changeWords(kind, m, to)}</g>`;
      const pic = N.nephron({ v, ghost: BV, target: to, cupLabel: '', flow: phase, drugs: kind === 'osmotic' ? {} : { [kind]: span(t, HOLD, HOLD + .06) },
        mannitol: kind === 'osmotic' ? span(t, HOLD, HOLD + .1) : 0, bicarb: kind === 'ca' ? span(t, HOLD, HOLD + .1) : 0, words });
      const label = `${DRUG_NAME[kind]}, drawn over dashed outlines of the normal arrows, urine bars and blood level. ${kind === 'osmotic' ? '' : 'It '}${DRUG_LABEL[kind]}`;
      return { svg: svg(label, pic, { h: H }), readout: readout(changeRows(kind, m).map(([k2, d, w]) => [k2, d, w])) };
    }),
  };
}

const scenes = {
  meet: meetPicture,
  filter: { duration: 6000, loop: true, render: needData(t => svg('Close-up of the filter. A wide arteriole brings blood in at the top left into a tuft of looping capillaries inside a cup, Bowman\'s capsule, and a narrower arteriole takes it out at the bottom left. Red blood cells and rounded proteins stay in the capillaries. Pale blue drops of water and amber dots of salt pass out through the capillary walls into the space inside the cup, flow round it and leave on the right into the tube as filtrate.', filterPicture(t), { h: 380 })) },
  back: { duration: 3200, render: needData(t => svg('Three columns. The first, filtered each day, is very tall. The second, taken back into the blood, rises to almost the same height, about 99 percent of it. The third, left as urine, is only a thin sliver, shown enlarged in a magnifying circle.', backPicture(t), { h: 340 })) },
  osmosis: { duration: 4600, render: t => svg('Close-up of the tube wall: the fluid inside the tube on the left, a row of three tube cells with a brush border facing it, and a capillary of blood on the right. First amber dots of salt are carried through a carrier in each cell\'s inner surface, across the cell and out through a pump on its outer side into the blood. Then pale blue drops of water follow them across on their own, between the cells and through them.', osmosisPicture(t), { h: 374 }) },
  pt: segScene('pt'),
  desc: segScene('desc'),
  tal: segScene('tal'),
  dct: segScene('dct'),
  'cd-salt': segScene('cd-salt'),
  'cd-water': segScene('cd-water'),
  whole: { duration: 6000, loop: true, render: whole },
  volume: volumePicture,
  loop: changeScene('loop'),
  thiazide: changeScene('thiazide'),
  ksp: changeScene('ksp'),
  ca: changeScene('ca'),
  osmotic: changeScene('osmotic'),
};


/* ---------- Shared drug settings (Clinical values + Explore freely) ---------- */
const STORE_KEY = 'lab.nephron-diuretics.v1';
const SLIDERS = [
  { key: 'loop', label: 'Loop diuretic', what: 'thick ascending limb carrier blocked' },
  { key: 'thiazide', label: 'Thiazide', what: 'distal tubule carrier blocked' },
  { key: 'ksp', label: 'Potassium-sparing', what: 'collecting duct channel or its aldosterone signal blocked' },
  { key: 'ca', label: 'Carbonic anhydrase inhibitor', what: 'proximal bicarbonate-linked salt uptake blocked' },
  { key: 'osmotic', label: 'Osmotic diuretic', what: 'a solute the tube never takes back' },
];
const PRESETS = [
  { id: 'none', label: 'No drug', set: {},
    text: 'The reference nephron, calibrated to the textbook share of sodium each segment takes back (see Clinical values): most goes back in the proximal tubule, a large share in the thick ascending limb, a little in the distal tubule and collecting duct, and only a sliver reaches the urine. Every other scenario starts from here.' },
  { id: 'loop', label: 'Loop diuretic', set: { loop: 1 },
    text: 'The thick ascending limb normally takes back a large share of the filtered sodium. Blocked, it sends that sodium on; the distal tubule and collecting duct catch some, but their uptake saturates, so far more sodium leaves than with any other single drug. The medulla also loses much of its salt gradient, so the kidney can concentrate urine much less: a large volume of urine closer to the strength of plasma.' },
  { id: 'thiazide', label: 'Thiazide', set: { thiazide: 1 },
    text: 'The distal tubule normally takes back only a small share of the filtered sodium, so blocking it adds only a little to what leaves. The medulla keeps its gradient, so urine stays concentrated. A modest, steady effect.' },
  { id: 'ksp', label: 'Potassium-sparing', set: { ksp: 1 },
    text: 'The collecting duct handles only the last few percent of sodium, so the extra sodium lost is small. Its sodium uptake is what drives potassium into the urine, so potassium is kept and plasma potassium rises.' },
  { id: 'ca', label: 'Carbonic anhydrase inhibitor', set: { ca: 1 },
    text: 'Much more sodium leaves the proximal tubule, but the thick ascending limb, sitting downstream with spare capacity, catches most of it. Only a few percent more reach the urine. In the model, plasma bicarbonate is simply lowered to stand for the bicarbonate lost in the urine.' },
  { id: 'osmotic', label: 'Osmotic diuretic', set: { osmotic: 1 },
    text: 'Mannitol is filtered and never taken back. It holds water in the proximal tubule and descending limb, and at the end it needs water to carry it out. Water out rises far more than sodium out.' },
  { id: 'loop-thz', label: 'Loop + thiazide', set: { loop: 1, thiazide: 1 },
    text: 'Sequential blockade: with the loop blocked, the distal tubule is the main place left to catch the flood of sodium. Blocking it too lets even more through: more than either drug alone, and more potassium is lost.' },
];
let drugs = loadSaved(), activeState = null, picked = null;
function loadSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'), d = { ...NO_DRUG };
    for (const k of DRUGS) { const v = Number(raw[k]); if (Number.isFinite(v) && v >= 0 && v <= 1) d[k] = v; }
    return d;
  } catch { return { ...NO_DRUG }; }
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(drugs)); } catch { /* storage unavailable */ } }
const same = (a, b) => DRUGS.every(k => Math.abs((a[k] || 0) - (b[k] || 0)) < 1e-9);
const matchingPreset = () => PRESETS.find(p => same({ ...NO_DRUG, ...p.set }, drugs));
const strength = v => v <= 0 ? 'off' : `${Math.round(v * 100)} % of the model's strongest`;

function setDrugs(next, note) {
  drugs = { ...drugs, ...next };
  for (const k of DRUGS) drugs[k] = Math.round(clamp(drugs[k], 0, 1) * 100) / 100;
  save();
  if (note !== undefined) picked = note;
  update();
}
function syncControls() {
  for (const s of SLIDERS) for (const pre of ['', 'clinical-']) {
    const input = $(`#${pre}${s.key}`), out = $(`#${pre}${s.key}-label`);
    if (!input) continue;
    input.value = drugs[s.key];
    out.textContent = drugs[s.key] <= 0 ? 'off' : `${Math.round(drugs[s.key] * 100)} %`;
    input.setAttribute('aria-valuetext', strength(drugs[s.key]));
  }
  const match = matchingPreset();
  for (const r of $$('#presets input')) r.checked = !!match && r.value === match.id;
  const note = $('#preset-note');
  if (match) note.innerHTML = `<b>${esc(match.label)}.</b> ${esc(match.text)}`;
  else note.innerHTML = `<b>Custom mix:</b> ${esc(SLIDERS.filter(s => drugs[s.key] > 0).map(s => `${s.label.toLowerCase()} ${Math.round(drugs[s.key] * 100)} %`).join(', '))}. The dashed outlines show the nephron with no drug.`;
}

/* ---------- Explore freely: the nephron, the tube chart, the numbers ---------- */
function picture(m, label) {
  const v = N.vis(m), blocks = Object.fromEntries(DRUGS.filter(k => k !== 'osmotic' && drugs[k] > 0).map(k => [k, clamp(drugs[k] * 1.4, .25, 1)]));
  let words = '';
  const y0 = N.gaugeY(BV.level), y1 = N.gaugeY(v.level);
  if (y1 - y0 > 2) words += blueArrow([N.GA.x + N.GA.w + 12, y0], [N.GA.x + N.GA.w + 12, Math.max(y1, y0 + 12)]);
  const s = N.nephron({ v, ghost: BV, flow: drugs.osmotic > 0 || drugs.ca > 0 ? 0 : null, drugs: blocks, mannitol: drugs.osmotic, bicarb: drugs.ca, words });
  return svg(label, s, { h: H });
}
// Salt and water left in the tube after each stop, as a share of what was filtered (log scale).
const STOPS = ['filtered', 'proximal', 'loop down', 'loop up', 'distal', 'urine'];
function chartSvg(m) {
  const X0 = 84, X1 = 400, Y0 = 50, Y1 = 250, LO = -1, HI = 2;
  const cx = i => X0 + i * (X1 - X0) / (STOPS.length - 1);
  const cy = v => Y0 + (HI - Math.log10(Math.max(10 ** LO, v))) / (HI - LO) * (Y1 - Y0);
  const pts = arr => arr.map((v, i) => [cx(i), cy(v)]);
  let s = axes({ x0: X0, y0: Y1, x1: X1, y1: Y0 - 14, arrows: false });
  for (const v of [.1, 1, 10, 100]) s += `<path d="M${X0 - 5} ${f(cy(v))} H${X0}" stroke="${C.ink}" stroke-width="1.5"/>` + text(X0 - 9, cy(v) + 6, `${v} %`, 'xs muted', 'end');
  STOPS.forEach((w, i) => { s += `<path d="M${f(cx(i))} ${Y1} V${Y1 + 5}" stroke="${C.ink}" stroke-width="1.5"/><text transform="translate(${f(cx(i) + 4)} ${Y1 + 20}) rotate(-40)" text-anchor="end" class="xs">${w}</text>`; });
  s += `<g class="ghost" data-ghost="normal">${curve(pts(BASE.saltLeft), { role: 'ghost' })}${curve(pts(BASE.waterLeft), { role: 'ghost' })}</g>`;
  s += curve(pts(m.waterLeft), { col: N.WATER.line }) + curve(pts(m.saltLeft), { col: N.SALT.line });
  m.saltLeft.forEach((v, i) => { s += N.saltIcon(cx(i), cy(v), true); });
  m.waterLeft.forEach((v, i) => { s += N.dropIcon(cx(i), cy(v), true); });
  // the last values, named beside the ends of their lines and kept a clear step apart
  const ends = [['salt', m.saltOut, 'amber'], ['water', m.waterOut, '']].sort((a, b) => b[1] - a[1]), GAP = 48;
  const mid = clamp((cy(ends[0][1]) + cy(ends[1][1])) / 2, Y0 + 24, Y1 - 24), half = Math.max(GAP, cy(ends[1][1]) - cy(ends[0][1])) / 2;
  ends.forEach(([w, v, tone], i) => { const y = clamp(mid + (i ? half : -half), Y0, Y1); s += text(X1 + 16, y - 3, w, `xs b ${tone}`, 'start') + text(X1 + 16, y + 17, `${fmt(v, 1)} %`, `xs b ${tone}`, 'start'); });
  s += text(16, 26, 'left in the tube, % of filtered', 'xs b', 'start');
  return svg(`Chart of salt and water left in the tube after each stop, on a log scale, with dashed grey lines for no drug: an amber line with salt dots and a blue line with water drops. Salt: ${m.saltLeft.map(v => fmt(v, 1)).join(', ')} %. Water: ${m.waterLeft.map(v => fmt(v, 1)).join(', ')} %. Stops: ${STOPS.join(', ')}.`, s, { h: 336 });
}
function exploreRows(m) {
  return [['Salt in urine', dir(m.saltOut, BASE.saltOut)], ['Water in urine', dir(m.waterOut, BASE.waterOut)], ['Blood volume', dir(m.bv, BASE.bv)], ['Blood potassium', dir(m.k, BASE.k)], ['Blood bicarbonate', dir(m.hco3, BASE.hco3)]]
    .map(([k, d]) => [k, d, d === 'same' ? 'about the same' : k === 'Blood volume' || k.startsWith('Salt') || k.startsWith('Water') ? WORD[d] : (d === 'up' ? 'higher' : 'lower')]);
}
function describe(m) {
  return `Sodium taken back: proximal tubule ${fmt(m.s.pt, 1)} %, thick ascending limb ${fmt(m.s.tal, 1)} %, distal tubule ${fmt(m.s.dct, 1)} %, collecting duct ${fmt(m.s.cd, 1)} % of the filtered amount. In the urine: sodium ${fmt(m.saltOut, 1)} % and water ${fmt(m.waterOut, 1)} % of the filtered amount. Blood volume index ${fmt(m.bv * 100, 1)}.`;
}

function update() {
  if (!BASE) return;
  syncControls();
  const m = run(drugs);
  const label = `Model nephron with these settings, drawn over dashed outlines of the nephron with no drug. ${describe(m)}`;
  $('#explore-visual').innerHTML = picture(m, label) + readout(exploreRows(m));
  $('#explore-chart').innerHTML = chartSvg(m);
  $('#clinical-visual').innerHTML = picture(m, label);
  $('#model-results').textContent = `Illustrative model: salt out ${fmt(m.saltOut, 1)} % of filtered · water out ${fmt(m.waterOut, 1)} % of filtered · urine ${fmt(m.urine / 1000, 1)} L/day · blood volume index ${fmt(m.bv * 100, 1)} (100 with no drug) · potassium ${fmt(m.k, 1)} mmol/L · bicarbonate ${fmt(m.hco3, 1)} mmol/L.`;
  const rows = [
    ['Proximal tubule', m.saltIn.pt, m.s.pt, m.waterIn.pt, m.w.pt],
    ['Loop, going down', m.saltIn.desc, m.s.desc, m.waterIn.desc, m.w.desc],
    ['Thick ascending limb', m.saltIn.tal, m.s.tal, m.waterIn.tal, m.w.tal],
    ['Distal tubule', m.saltIn.dct, m.s.dct, m.waterIn.dct, m.w.dct],
    ['Collecting duct', m.saltIn.cd, m.s.cd, m.waterIn.cd, m.w.cd],
  ];
  $('#seg-list').innerHTML = rows.map(([n, si, sb, wi, wb]) => `<li><b>${n}</b>: salt in ${fmt(si, 1)}, salt back ${fmt(sb, 1)}; water in ${fmt(wi, 1)}, water back ${fmt(wb, 1)}</li>`).join('')
    + `<li><b>Urine</b>: salt ${fmt(m.saltOut, 1)}, water ${fmt(m.waterOut, 1)}</li>`;
  renderClinical(m);
  announce(m);
}
let announceTimer = 0;
function announce(m) {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    $('#cv-live').textContent = `Model: sodium in urine ${fmt(m.saltOut, 1)} percent of filtered, water ${fmt(m.waterOut, 1)} percent, urine ${fmt(m.urine / 1000, 1)} litres a day, potassium ${fmt(m.k, 1)}, bicarbonate ${fmt(m.hco3, 1)}.`;
  }, 400);
}

/* ---------- Clinical values ---------- */
// Every reference number lives in clinical-values.json; this code only draws it.
const SHIFT = { up: '↑ Expected increase', down: '↓ Expected decrease', none: '↔ Little or no change', variable: '↕ Variable' };
const MODEL_DIR = { up: 'model rises', down: 'model falls', same: 'model about the same' };
const places = x => x === null ? 0 : (String(x).split('.')[1] || '').length;
const decimals = v => /%/.test(v.unit) ? 1 : Math.max(places(v.low), places(v.high), places(v.typical));
const hasBand = v => v.low !== null && v.high !== null;
const upperOnly = v => v.low === null && v.high !== null;
function modelValue(key, m) {
  if (!m || !key) return null;
  return { urine: m.urine, pt_na: m.s.pt, tal_na: m.s.tal, dct_na: m.s.dct, cd_na: m.s.cd, fena: m.saltOut, k: m.k, hco3: m.hco3 }[key] ?? null;
}
function niceCeil(x) { const mag = 10 ** Math.floor(Math.log10(x)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(k => k * mag).find(s => s >= x - 1e-9); }
function niceFloor(x) { if (x <= 0) return 0; const mag = 10 ** Math.floor(Math.log10(x)); return [10, 8, 6, 5, 4, 3, 2.5, 2, 1.5, 1].map(k => k * mag).find(s => s <= x + 1e-9); }
// The bar's ends: wide enough for the reference and for the model now and with no drug.
function axisFor(v, cur, bas) {
  let lo = 0, hi;
  if (hasBand(v)) { const w = v.high - v.low; lo = Math.max(0, v.low - 1.5 * w); hi = v.high + 1.5 * w; }
  else hi = (upperOnly(v) ? v.high : v.typical) * 2.5;
  if (/%/.test(v.unit)) hi = Math.min(100, hi);
  for (const x of [cur, bas]) if (x !== null) { if (x > hi) hi = x * 1.05; if (x < lo) lo = x * .95; }
  return [niceFloor(lo), niceCeil(hi)];
}
function gaugeSvg(v, cur, bas) {
  const [a, b] = axisFor(v, cur, bas), pos = x => f(20 + clamp((x - a) / (b - a), 0, 1) * 360);
  let s = '<path class="track" d="M20 23 H380"/>';
  if (hasBand(v)) s += `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>`;
  if (upperOnly(v)) s += `<rect class="band" x="${pos(a)}" y="12" width="${f(pos(v.high) - pos(a))}" height="22"/><path class="limit" d="M${pos(v.high)} 6 V40"/>`;
  if (v.typical !== null) s += `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
  if (bas !== null) s += `<line x1="${pos(bas)}" x2="${pos(bas)}" y1="2" y2="44" stroke="${C.muted}" stroke-width="3" stroke-dasharray="3 3"/>`;
  if (cur !== null) s += `<line class="marker" x1="${pos(cur)}" x2="${pos(cur)}" y1="4" y2="42"/>`;
  return { s, a, b };
}
function refText(v) {
  const d = decimals(v);
  if (hasBand(v)) return `Textbook range ${fmt(v.low, d)} to ${fmt(v.high, d)} ${v.unit} (shaded)${v.typical !== null ? `, normal value ${fmt(v.typical, d)} (tick)` : ''}`;
  if (upperOnly(v)) return `Textbook: less than ${fmt(v.high)} ${v.unit} (shaded from zero)`;
  return `Textbook typical value about ${fmt(v.typical)} ${v.unit} (tick; no range given)`;
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  for (const st of cv.states) { const o = document.createElement('option'); o.value = st.id; o.textContent = st.label; $('#clinical-state').append(o); }
  for (const v of cv.values) {
    const row = document.createElement('div');
    row.className = 'value-row'; row.dataset.cv = v.id;
    const left = document.createElement('div');
    left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction quiet"></div>';
    left.querySelector('h3').textContent = v.label;
    const right = document.createElement('div');
    right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"></svg><div class="key"></div>`;
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${refText(v)}, a blue marker for the current illustrative model and a dashed marker for the model with no drug`);
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
    row.append(left, right, cite);
    $('#value-rows').append(row);
  }
  for (const [id, full] of Object.entries(cv.sources)) { const li = document.createElement('li'); li.textContent = `[${id}] ${full}`; $('#sources').append(li); }
  // Say plainly where the teaching model's own baseline differs from the reference values.
  const gaps = cv.values.map(v => {
    const x = modelValue(v.modelKey, BASE), d = decimals(v);
    if (x === null) return null;
    if (hasBand(v) && (x < v.low || x > v.high)) return `${v.label}: model ${fmt(x, d)} ${v.unit}, outside the typical ${fmt(v.low, d)} to ${fmt(v.high, d)}`;
    if (upperOnly(v) && x >= v.high) return `${v.label}: model ${fmt(x, d)} ${v.unit}, not below the typical upper limit`;
    if (!hasBand(v) && !upperOnly(v) && Math.abs(+x.toFixed(d) - v.typical) >= 10 ** -d / 2) return `${v.label}: model ${fmt(x, d)} against a typical ${fmt(v.typical)} ${v.unit}`;
    return null;
  }).filter(Boolean);
  $('#baseline-note').textContent = gaps.length ? `With no drug, the teaching model differs from the reference here: ${gaps.join('; ')}.` : 'With no drug, the teaching model sits on every reference value shown.';
}
function renderClinical(m) {
  if (!cv) return;
  const st = activeState && same({ ...NO_DRUG, ...activeState.model }, drugs) ? activeState : null;
  if (!st) { $('#clinical-state').value = same(drugs, NO_DRUG) ? '' : '__custom'; }
  $('#state-summary').textContent = st ? `${st.label}: ${st.summary} The model now shows this drug at its strongest setting.`
    : same(drugs, NO_DRUG) ? 'No drug: the model\'s baseline. The dashed marker on each bar is where it sits.' : 'Custom model settings. Pick a drug to see which way the source says each value moves.';
  $('#state-source').textContent = st ? `${st.context ? 'Assumes: ' + st.context + ' ' : ''}In the model: ${MODEL_NOTES[Object.keys(st.model)[0]] || ''} Directions: ${st.where} [${st.source}]` : '';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const cur = modelValue(v.modelKey, m), bas = modelValue(v.modelKey, BASE), d = decimals(v);
    const g = gaugeSvg(v, cur, bas);
    row.querySelector('svg').innerHTML = g.s;
    row.querySelector('.key').textContent = `${refText(v)} · bar runs ${fmt(g.a, g.b - g.a < 20 ? 1 : 0)} to ${fmt(g.b, g.b - g.a < 20 ? 1 : 0)} · blue line: model now · dashed line: model with no drug`;
    if (cur === null) { row.querySelector('.reading').textContent = 'n/a'; row.querySelector('.status').textContent = 'Not in the model'; continue; }
    let where, shown = d;
    if (hasBand(v) || upperOnly(v)) {
      const inside = x => (!hasBand(v) || x >= v.low) && (hasBand(v) ? x <= v.high : x < v.high);
      where = inside(cur) ? 'within typical range' : hasBand(v) && cur < v.low ? 'below typical range' : 'above typical range';
      // If rounding would hide which side of a bound the value is on, print one more decimal.
      while (!inside(cur) && shown < d + 3 && inside(+cur.toFixed(shown))) shown++;
    } else {
      const diff = +cur.toFixed(d) - v.typical;
      where = Math.abs(diff) < 10 ** -d / 2 ? 'at the typical value' : `${diff > 0 ? 'above' : 'below'} the typical value`;
    }
    row.querySelector('.reading').textContent = `${fmt(cur, shown)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${where}`;
    const dirEl = row.querySelector('.direction');
    const md = dir(cur, bas), expect = st?.shifts[v.id];
    const differs = expect && expect !== 'variable' && ((expect === 'none') !== (md === 'same') || (expect === 'up' && md === 'down') || (expect === 'down' && md === 'up'));
    dirEl.textContent = st ? `${expect ? SHIFT[expect] : 'Not listed in the cited source'} · ${MODEL_DIR[md]}${differs ? ' (differs)' : ''}` : '';
    dirEl.classList.toggle('quiet', !expect);
  }
}

/* ---------- About the model: written from the calibrated constants, so it always matches ---------- */
function describeModel() {
  const n = (x, d = 3) => String(+x.toFixed(d));
  $('#eq').innerHTML = [
    `Proximal: Na_pt = 100 · ${n(CAL.ptFrac)} · (1 − ${P.caBlock}·CA) · (1 − ${P.osmPt}·Osm); W_pt = Na_pt · (1 − ${P.osmPtWater}·Osm)`,
    `Gradient: g = (1 − ${P.gradLoop}·Loop) · (1 − ${P.gradOsm}·Osm)`,
    `Loop down: W_d = W_in · ${P.descFrac} · g · (1 − ${P.osmDesc}·Osm)`,
    `Loop up: Na_tal = Na_in · ${n(CAL.talFrac)} · (1 − ${P.loopBlock}·Loop)`,
    `Distal: Na_dct = ${n(CAL.dctMax)} · (1 − ${P.thzBlock}·Thz) · Na_in ÷ (${n(CAL.dctHalf)} + Na_in)`,
    `Collecting: Na_cd = ${n(CAL.cdMax)} · (1 − ${P.kspBlock}·Ksp) · Na_in ÷ (${n(CAL.cdHalf)} + Na_in)`,
    `Urine water: W_out = min(W_in, (${P.saltOsm}·Na_out + ${P.otherOsm} + ${P.mannitolOsm}·Osm) ÷ (1 + ${P.concGain}·g))`,
    `Urine: ${fmt(CAL.urine)} mL/day × W_out ÷ W_out(no drug)`,
  ].map(l => `<code>${esc(l)}</code>`).join('<br>');
  $('#about-cal').textContent = `The proximal and thick ascending limb fractions and the distal and collecting duct constants are calculated from the textbook share of sodium each segment takes back, in clinical-values.json; the collecting duct is set so that, with no drug, half of the source's "less than ${fmt(cv.values.find(v => v.id === 'fena').high)} %" upper limit is excreted. Urine output is scaled to the typical daily value in the same file.`;
  $('#about-k').textContent = `Potassium: secretion is driven by the sodium and flow reaching the collecting duct and cut by blocking aldosterone's channel; plasma potassium settles at ${fmt(CAL.kBase, 1)} × drive to the power −${P.kExp}, where ${fmt(CAL.kBase, 1)} is the textbook normal value.`;
  $('#about-hco3').textContent = `Bicarbonate starts at the textbook normal value (${fmt(CAL.hco3Base)}), falls with carbonic anhydrase inhibition and dips a little with potassium-sparing drugs. It rises with volume loss as a crude stand-in for contraction alkalosis, which in the body is driven by angiotensin II and aldosterone, hormones the model leaves out.`;
}

/* ---------- Wiring ---------- */
function buildControls() {
  const box = $('#presets');
  for (const p of PRESETS) {
    const l = document.createElement('label');
    l.className = 'choice';
    l.innerHTML = `<input type="radio" name="preset" value="${p.id}"> ${esc(p.label)}`;
    l.querySelector('input').addEventListener('change', () => { activeState = null; setDrugs({ ...NO_DRUG, ...p.set }); });
    box.append(l);
  }
  for (const s of SLIDERS) for (const pre of ['', 'clinical-']) {
    const input = $(`#${pre}${s.key}`);
    input?.addEventListener('input', () => { activeState = null; setDrugs({ [s.key]: Number(input.value) }); });
  }
  $('#reset').addEventListener('click', () => { activeState = null; setDrugs({ ...NO_DRUG }); });
  $('#clinical-reset').addEventListener('click', () => { activeState = null; setDrugs({ ...NO_DRUG }); });
  $('#clinical-state').addEventListener('change', e => {
    activeState = cv?.states.find(s => s.id === e.target.value) || null;
    setDrugs({ ...NO_DRUG, ...(activeState ? activeState.model : {}) });
  });
}
const clinicalControls = $$('#clinical select, #clinical input, #clinical button');
clinicalControls.forEach(el => { el.disabled = true; });
async function load() {
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error('Reference file unavailable');
    cv = await res.json();
    calibrate(cv);
    BASE = run(NO_DRUG);
    BV = N.vis(BASE);
    buildClinical();
    describeModel();
    buildControls();
    clinicalControls.forEach(el => { el.disabled = false; });
    update();
  } catch (err) {
    cv = null; BASE = null;
    console.warn('nephron-diuretics: reference data did not load', err);
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = 'The reference file did not load, so the model cannot be calibrated. Reload the page to try again; the lesson\'s words still read in order.';
  }
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
