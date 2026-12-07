// Lesson 37: Cell injury, necrosis and apoptosis. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - One cell, drawn the same way everywhere: golden membrane, cytoplasm, a blue-grey nucleus, orange
//     mitochondria, lavender lysosomes (bags of enzymes) and a sage peroxisome. Spilled contents are small
//     sage diamonds, free radicals red-edged sparks, antioxidants green hexagons. Kit blue is only ever a
//     change: an arrow, or the words that name it.
//   - The "What changes it" pictures, Explore freely and Clinical values are drawn from model.js: the cell's
//     size, membrane, nucleus, outline and spill follow the model's numbers (swelling drawn larger than
//     life), over a dashed ghost of the normal cell, with a damage bar against the point of no return.
//   - No reference number lives in this file. The ALT baseline comes only from clinical-values.json; if it
//     cannot load, the model still runs but shows no ALT reading.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, mix, smooth, artGhost, arrowFixed, leader } from '/lab/kit/art/core.js';
import { nucleus, bilayer, transporter, enzyme } from '/lab/kit/art/cell.js';
import { ion, o2, glucose, water } from '/lab/kit/art/molecules.js';
import { THRESHOLD, solve, anchorsFrom, altMax } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink;

/* ---------- Glyphs ---------- */
const at = (g, x, y, extra = '') => `<g transform="translate(${f(x)} ${f(y)})"${extra}>${g}</g>`;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
// One named part over art that names its own parts: the inner names are dropped, so parts never nest.
const flat = (name, markup, extra = '') => `<g data-part="${name}"${extra ? ' ' + extra : ''}>${markup.replace(/data-part=/g, 'data-sub=')}</g>`;
const arrowB = (a, b, w = 3.5) => arrowFixed(a, b, { col: BLUE, w, head: { l: 10, w: 6 } });
const arrowK = (a, b, w = 2.5) => arrowFixed(a, b, { col: INK, w, head: { l: 9, w: 5.5 } });
const NA = ion('na').svg;
const K = ion('k', { s: 0.82 }).svg;
const DROP = water({ s: 1.1 }).svg;
const O2 = o2({ s: 1.5 }).svg;
const SUGAR = glucose().svg;
const circleD = (x, y, r) => `M${f(x - r)} ${f(y)} A${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)} A${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)} Z`;
// ATP: adenine, then a row of three phosphates (lesson-local, small enough to travel in a lane)
const ATP = `<g data-part="atp"><circle cx="-9" cy="0" r="6" fill="${P.adenine.base}" stroke="${P.adenine.line}" stroke-width="1.2"/>${[0, 1, 2].map(i => `<circle cx="${f(1 + i * 7.5)}" cy="0" r="3.4" fill="${P.po4.base}" stroke="${P.po4.line}" stroke-width="1.1"/>`).join('')}</g>`;
// A free radical: a red-edged spark with one white dot for its unpaired electron
const starD = (r = 8) => smooth(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 2 * Math.PI, rr = i % 2 ? r * 0.45 : r; return [rr * Math.cos(a), rr * Math.sin(a)]; }), { closed: true });
const SPARK = `<g data-part="ros"><path d="${starD()}" fill="${P.oxygen.base}" stroke="${P.ui.red}" stroke-width="1.3"/><circle r="1.9" fill="#ffffff"/></g>`;
const hexD = r => `M${Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 2 * Math.PI + Math.PI / 6; return `${f(r * Math.cos(a))} ${f(r * Math.sin(a))}`; }).join(' L')} Z`;
const ANTIOX = `<g data-part="antioxidant"><path d="${hexD(6.5)}" fill="${mix(P.k.base, '#ffffff', 0.45)}" stroke="${P.k.line}" stroke-width="1.3"/></g>`;
const SPENT = `<g data-part="antioxidant"><path d="${hexD(6.5)}" fill="${mix(P.k.base, '#ffffff', 0.8)}" stroke="${P.k.line}" stroke-width="1.1" stroke-dasharray="3 2"/></g>`;
// spilled contents (proteins and enzymes from inside the cell): small sage diamonds
const BIT = `<path d="M0 -5 L4.5 0 L0 5 L-4.5 0 Z" fill="${P.protein.base}" stroke="${P.protein.line}" stroke-width="1.1"/>`;
function mitoG(x, y, rot, k = 1, sw = 0, part = 'mito') {
  const L = 30 * k * (1 + 0.2 * sw), H = 13 * k * (1 + 0.4 * sw);
  const cr = [1, 2, 3, 4].map(j => { const xx = -L / 2 + j * L / 5; return `M${f(xx)} ${f(-H / 2 + 2.2)} L${f(xx + 1)} ${f(H / 2 - 2.2)}`; }).join(' ');
  return `<g data-part="${part}" transform="translate(${f(x)} ${f(y)}) rotate(${rot})"><rect x="${f(-L / 2)}" y="${f(-H / 2)}" width="${f(L)}" height="${f(H)}" rx="${f(H / 2)}" fill="${P.mito.hi}" stroke="${P.mito.line}" stroke-width="1.4"/><rect x="${f(-L / 2 + 1.8)}" y="${f(-H / 2 + 1.8)}" width="${f(L - 3.6)}" height="${f(H - 3.6)}" rx="${f(H / 2 - 1.8)}" fill="${P.mito.base}"/><path d="${cr}" stroke="${P.mito.lo}" stroke-width="1.1" stroke-linecap="round"/></g>`;
}
function lysoG(x, y, k = 1, open = 0) {
  const r = 7 * k, dash = open > 0.05 ? ` stroke-dasharray="${f(6 - 4 * open)} ${f(2 + 6 * open)}"` : '';
  const dots = [[-2.6, -1.5], [2.4, -2], [0.2, 2.6]].map(([dx, dy]) => `<circle cx="${f(dx * k * (1 + 1.6 * open))}" cy="${f(dy * k * (1 + 1.6 * open))}" r="${f(1.4 * k)}" fill="${P.protein2.line}"/>`).join('');
  return `<g data-part="lysosome" transform="translate(${f(x)} ${f(y)})"><circle r="${f(r)}" fill="${P.protein2.hi}" fill-opacity="${f(1 - 0.7 * open)}" stroke="${P.protein2.line}" stroke-width="1.3"${dash}/>${dots}</g>`;
}
function peroxG(x, y, k = 1) {
  const r = 7.5 * k, c = 3.2 * k;
  return `<g data-part="peroxisome" transform="translate(${f(x)} ${f(y)})"><circle r="${f(r)}" fill="${P.protein.hi}" stroke="${P.protein.line}" stroke-width="1.3"/><rect x="${f(-c)}" y="${f(-c)}" width="${f(2 * c)}" height="${f(2 * c)}" transform="rotate(45)" fill="${P.protein.lo}"/></g>`;
}
function neutroG(x, y, k = 1) {
  const lobes = [[-4.5, -1.5], [0, 2.5], [4.5, -1.5]].map(([dx, dy]) => `<ellipse cx="${f(dx * k)}" cy="${f(dy * k)}" rx="${f(3.6 * k)}" ry="${f(3 * k)}" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1"/>`).join('');
  const gran = [[-6, 6], [6, 5], [0, -7], [-8, -5], [8, -6]].map(([dx, dy]) => `<circle cx="${f(dx * k)}" cy="${f(dy * k)}" r="${f(1.2 * k)}" fill="${P.neutrophil.granule}"/>`).join('');
  return `<g data-part="neutrophil" transform="translate(${f(x)} ${f(y)})"><circle r="${f(13 * k)}" fill="${P.neutrophil.base}" stroke="${P.neutrophil.line}" stroke-width="1.5"/>${gran}${lobes}</g>`;
}
function phagoG(x, y, k = 1, eaten = 0) {
  const d = smooth(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 2 * Math.PI, w = 1 + 0.16 * Math.sin(3 * a + 0.5) + 0.06 * Math.sin(7 * a); return [30 * k * w * Math.cos(a), 26 * k * w * Math.sin(a)]; }), { closed: true });
  const inside = eaten > 0.02 ? [[8, 6], [-2, 12], [12, -6]].slice(0, Math.ceil(3 * eaten)).map(([dx, dy]) => `<circle cx="${f(dx * k)}" cy="${f(dy * k)}" r="${f(5 * k)}" fill="${P.cytoplasm.hi}" stroke="${P.bilayerCore.line}" stroke-width="1.3"/>`).join('') : '';
  return `<g data-part="phagocyte" transform="translate(${f(x)} ${f(y)})"><path d="${d}" fill="${P.macrophage.base}" stroke="${P.macrophage.line}" stroke-width="1.6"/><ellipse cx="${f(-12 * k)}" cy="${f(-4 * k)}" rx="${f(9 * k)}" ry="${f(7 * k)}" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1.1"/>${inside}</g>`;
}

/* ---------- The cell ---------- */
// Organelles sit at fixed places as shares of the cell's radius, so a swelling cell carries them outward.
const ORG = {
  mito: [[0.45, -0.4, 25], [-0.6, 0.1, -65], [0.32, 0.55, 35]],
  lyso: [[0.62, -0.05], [-0.2, -0.66], [-0.38, 0.6]],
  perox: [[0.12, -0.62]],
  anti: [[0.62, 0.32], [-0.62, -0.32], [0.05, 0.72]],
  nuc: [-0.05, 0.02],
};
function cellOutline(cx, cy, r, { bleb = 0, wob = 0 } = {}) {
  const n = 60, pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI;
    const bump = Math.pow(Math.max(0, Math.cos(5 * (a - 0.35))), 6);
    const noise = 0.55 * Math.sin(3 * a + 1.3) + 0.45 * Math.sin(7 * a + 4.1);
    const k = 1 + 0.012 * Math.sin(a * 4 + 0.7) + bleb * 0.2 * bump + wob * 0.16 * noise;
    pts.push([cx + r * k * Math.cos(a), cy + r * k * 0.96 * Math.sin(a)]);
  }
  return smooth(pts, { closed: true });
}
const memPaths = (d, gaps = 0, w = 5) => {
  const dash = gaps > 0.02 ? ` stroke-dasharray="${f(46 - 22 * gaps)} ${f(3 + 13 * gaps)}"` : '';
  return `<path d="${d}" fill="none" stroke="${P.bilayerCore.line}" stroke-width="${w}" stroke-linejoin="round"${dash}/><path d="${d}" fill="none" stroke="${P.bilayerCore.base}" stroke-width="${f(w - 2.6)}" stroke-linejoin="round"${dash}/>`;
};
// st: cx, cy, r (drawn), base (normal radius, sets glyph sizes), bleb, wob (outline wobble), fade (dissolving),
// gaps (membrane broken), nucFade, condense, frag, lysoOpen, mitoSwell, hits (oxidative marks 0..1),
// memPart / nucPart (data-part names), antiox (draw the antioxidants), spent (share of antioxidants used).
function cellArt(st) {
  const { cx, cy, r, base = r, bleb = 0, wob = 0, fade: fd = 0, gaps = 0, nucFade = 0, condense = 0, frag = 0, lysoOpen = 0, mitoSwell = 0, hits = 0, memPart = 'membrane', nucPart = 'nucleus', antiox = false, spent = 0 } = st;
  const k = base / 78, d = cellOutline(cx, cy, r, { bleb, wob });
  const p = ([ux, uy]) => [cx + ux * r, cy + uy * r * 0.96];
  let b = `<path data-part="cytoplasm" d="${d}" fill="${P.cytoplasm.base}" fill-opacity="${f(1 - 0.85 * fd)}"/>`;
  if (fd < 0.5) b += `<ellipse cx="${f(cx - r * 0.35)}" cy="${f(cy - r * 0.45)}" rx="${f(r * 0.2)}" ry="${f(r * 0.1)}" transform="rotate(-25 ${f(cx - r * 0.35)} ${f(cy - r * 0.45)})" fill="#ffffff" fill-opacity="${f(0.2 * (1 - 2 * fd))}"/>`;
  let org = '';
  ORG.mito.forEach(([ux, uy, rot]) => { const [x, y] = p([ux, uy]); org += mitoG(x, y, rot, k, mitoSwell); });
  ORG.lyso.forEach(u => { const [x, y] = p(u); org += lysoG(x, y, k, lysoOpen); });
  ORG.perox.forEach(u => { const [x, y] = p(u); org += peroxG(x, y, k); });
  if (antiox) ORG.anti.forEach((u, i) => { const [x, y] = p(u); org += at(i < Math.round(spent * 3) ? SPENT : ANTIOX, x, y); });
  b += `<g ${fade(1 - fd)}>${org}</g>`;
  // the nucleus: normal (library), fading away (necrosis), or condensed and broken up (apoptosis)
  const [nx, ny] = p(ORG.nuc), nr = 25 * k * Math.pow(r / base, 0.3);
  if (condense < 0.98 && nucFade < 0.99) b += `<g ${fade((1 - nucFade) * (1 - condense) * (1 - fd))}>${nucleus({ r: nr, x: nx, y: ny, parts: { nucleus: nucPart } }).svg}</g>`;
  if (condense > 0.02) {
    const cr = nr * (1 - 0.35 * condense), dark = mix(P.nucleus.base, P.nucleolus.base, condense);
    let cg = '';
    if (frag < 0.05) cg = `<ellipse cx="${f(nx)}" cy="${f(ny)}" rx="${f(cr)}" ry="${f(cr * 0.92)}" fill="${dark}" stroke="${P.nucleolus.line}" stroke-width="1.6"/>`;
    else {
      const beads = [[-0.45, -0.35], [0.45, -0.3], [-0.3, 0.45], [0.4, 0.42]];
      cg = beads.map(([dx, dy]) => `<circle cx="${f(nx + dx * cr * (0.3 + 1.1 * frag))}" cy="${f(ny + dy * cr * (0.3 + 1.1 * frag))}" r="${f(cr * lerp(0.75, 0.42, frag))}" fill="${dark}" stroke="${P.nucleolus.line}" stroke-width="1.4"/>`).join('');
    }
    b += `<g data-part="${nucPart}" ${fade(condense)}>${cg}</g>`;
  }
  b += `<g data-part="${memPart}" ${fade(1 - fd)}>${memPaths(d, gaps)}</g>`;
  if (hits > 0.02) {
    const n = Math.round(12 * hits);
    let h = '';
    for (let i = 0; i < n; i++) { const a = (i * 137.5 + 20) * Math.PI / 180, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.96; h += `<path d="M${f(x - 5 * Math.cos(a))} ${f(y - 5 * Math.sin(a))} L${f(x + 5 * Math.cos(a))} ${f(y + 5 * Math.sin(a))}" stroke="${P.ui.red}" stroke-width="3" stroke-linecap="round"/>`; }
    b += `<g data-part="hits">${h}</g>`;
  }
  return b;
}
// Spilled contents drifting out through the broken membrane, on the left and lower side of the cell.
const LEAK = Array.from({ length: 16 }, (_, i) => ({ a: (128 + (i % 8) * 14 + (i >= 8 ? 7 : 0)) * Math.PI / 180, k: i >= 8 ? 0.95 : 0.35 + (i % 3) * 0.1 }));
function leakArt(cx, cy, r, leak, sc = 1) {
  if (leak < 0.02) return '';
  const n = Math.round(16 * leak * (sc < 1 ? 0.5 : 1)), g = sc < 1 ? `<g transform="scale(${sc})">${BIT}</g>` : BIT;
  return `<g data-part="contents">${LEAK.slice(0, n).map(({ a, k }) => at(g, cx + Math.cos(a) * (r + 10 * sc + 46 * sc * leak * k), cy + Math.sin(a) * (r + 10 * sc + 46 * sc * leak * k))).join('')}</g>`;
}

/* ---------- The model picture (What changes it, Explore, Clinical values) ---------- */
const CELL = { cx: 190, cy: 200, R0: 78 };
const AMP = 1.5;   // swelling drawn larger than life
const drawnR = swell => CELL.R0 * Math.sqrt(Math.max(0.3, 1 + AMP * (swell - 1)));
const PIC_H = 404;
const PIECES = [[200, 0.95], [235, 1.0], [165, 0.9]];
// opts: cells (draw neutrophils and the phagocyte), memPart, nucPart, ghost
function modelArt(m, { cells = true, memPart, nucPart, ghost = true } = {}) {
  const { cx, cy, R0 } = CELL, r = drawnR(m.swell), apo = m.death === 'apoptosis', rad = m.stress === 'radicals';
  let b = '';
  const liquid = 1 - m.outline;
  if (liquid > 0.02) b += `<path data-part="liquid" d="${cellOutline(cx, cy, r * (1 + 0.25 * liquid), { wob: 0.6 + liquid })}" fill="${P.exudate.base}" fill-opacity="${f(0.75 * liquid)}" stroke="${P.exudate.line}" stroke-width="1.2" stroke-opacity="${f(liquid)}"/>`;
  b += leakArt(cx, cy, r, m.leak * (1 - 0.6 * liquid));
  // apoptosis: pieces bud off the blebs and drift to the phagocyte, which eats them
  const PH = [64, 306];
  if (apo && m.split > 0.02) {
    PIECES.forEach(([deg, kk], i) => {
      const a = deg * Math.PI / 180, out = r * kk + 18 * m.split, x0 = cx + Math.cos(a) * out, y0 = cy + Math.sin(a) * out;
      const e = ease.inOut(m.cleared), x = lerp(x0, PH[0] + [8, -2, 12][i], e), y = lerp(y0, PH[1] + [6, 12, -6][i], e), pr = lerp(15, 5, e);
      if (e < 0.97) b += `<g data-part="apoptosis-piece" ${fade(m.split * (1 - e))}><circle cx="${f(x)}" cy="${f(y)}" r="${f(pr)}" fill="${P.cytoplasm.base}"/>${memPaths(circleD(x, y, pr), 0, 4)}<circle cx="${f(x + pr * 0.15)}" cy="${f(y)}" r="${f(pr * 0.35)}" fill="${P.nucleolus.base}"/></g>`;
    });
  }
  b += cellArt({ cx, cy, r, base: R0, bleb: m.bleb, wob: 0.5 * liquid, fade: liquid, gaps: 1 - m.membrane, nucFade: m.nucleusGone, condense: m.condense, frag: m.frag, lysoOpen: m.death === 'liquefactive' ? m.leak : 0, mitoSwell: m.death && !apo && !rad ? m.leak : 0, hits: rad ? m.damage : 0, memPart, nucPart, antiox: rad, spent: rad ? clamp(m.defenses / m.ros) : 0 });
  if (rad) {
    // radicals the defenses have not caught, inside the membrane
    const loose = Math.round(10 * m.excess);
    let s = '';
    for (let i = 0; i < loose; i++) { const a = (i * 72 + 210) * Math.PI / 180; s += at(SPARK, cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.72); }
    b += s;
  }
  if (ghost) b += `<g data-ghost="normal">${artGhost(circleD(cx, cy, R0))}</g>`;
  if (cells && m.inflammation > 0.05) {
    const N = [[44, 120], [52, 292], [146, 334]], n = Math.max(1, Math.round(3 * m.inflammation));
    b += N.slice(0, n).map(([x, y], i) => `<g ${fade(clamp(m.inflammation * 3 - i))}>${neutroG(x - 30 * (1 - m.inflammation), y)}</g>`).join('');
  }
  if (cells && apo && m.split > 0.02) b += `<g ${fade(m.split * 1.5)}>${phagoG(PH[0] - 40 * (1 - m.split), PH[1], 1, m.cleared)}</g>`;
  b += meterArt(m.damage);
  return b;
}
// The damage bar under every model picture, with the point of no return at half the scale.
const MET = { x0: 96, x1: 380, y: 368, h: 14 };
function meterArt(dmg) {
  const { x0, x1, y, h } = MET, xT = lerp(x0, x1, THRESHOLD), xd = lerp(x0, x1, clamp(dmg, 0, 1));
  const col = dmg >= THRESHOLD ? P.ui.red : BLUE;
  let s = text(16, y + 12, 'damage', 'xs b', 'start');
  s += `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}" rx="7" fill="${P.ui.paper}" stroke="${P.ui.rule}" stroke-width="1.5"/>`;
  if (dmg > 0.005) s += `<rect x="${x0}" y="${y}" width="${f(Math.max(h, xd - x0))}" height="${h}" rx="7" fill="${col}" fill-opacity=".85"/>`;
  s += `<path d="M${f(xT)} ${y - 8} V${y + h + 6}" stroke="${INK}" stroke-width="2.2"/>`;
  s += text(xT, y - 13, 'point of no return', 'xs muted');
  s += text(x1 + 10, y + 12, `${Math.round(dmg * 100)}%`, `xs b${dmg >= THRESHOLD ? ' red' : ''}`, 'start');
  return s;
}
const pct = x => `${Math.round(x * 100)}%`;
function compareRows(m) {
  const rows = [['ATP', m.atp < 0.995 ? 'down' : 'same', m.atp < 0.995 ? `${pct(m.atp)} of normal` : 'normal']];
  if (m.death === 'apoptosis') rows.push(['Caspases', m.caspase > 0.01 ? 'up' : 'same', m.caspase > 0.01 ? 'switched on' : 'off']);
  else if (m.stress === 'radicals') rows.push(['Free radicals', m.excess > 0.005 ? 'up' : 'same', m.excess > 0.005 ? 'more than the defenses catch' : 'all caught']);
  else rows.push(['Cell size', Math.abs(m.swell - 1) < 0.005 ? 'same' : m.swell > 1 ? 'up' : 'down', Math.abs(m.swell - 1) < 0.005 ? 'normal' : `+${Math.round((m.swell - 1) * 100)}%`]);
  rows.push(['Membrane', m.membrane > 0.995 ? 'same' : 'down', m.membrane > 0.995 ? 'intact' : m.membrane < 0.005 ? 'broken' : `${pct(m.membrane)} intact`]);
  rows.push(['Contents spilled', m.leak > 0.005 ? 'up' : 'same', m.leak > 0.005 ? pct(m.leak) : 'none']);
  rows.push(['Damage', m.damage > 0.005 ? 'up' : 'same', `${pct(m.damage)}, ${m.past ? 'past' : 'short of'} the point of no return`]);
  return rows;
}
const describe = m => compareRows(m).map(([k, , w]) => `${k.toLowerCase()}: ${w}`).join('; ');

/* ---------- What changes it ---------- */
let anchors = null;   // the data file's modelBaseline once it loads; until then (or if it fails) there is no ALT reading
const CHANGE = {
  reversible: {
    set: { stress: 'ischemia', time: 0.4 }, title: 'Low oxygen for a short while',
    stages: [[0, 'oxygen falls'], [0.35, 'water follows sodium in']],
    words(m, r) {
      const { cx, cy, R0 } = CELL, a = -0.6, g = [cx + Math.cos(a) * R0, cy + Math.sin(a) * R0 * 0.96], n = [cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4) * 0.96];
      let s = (r - R0 > 8 ? arrowB(g, n, 3) : '') + text(312, 128, '↑ cell swells', 'sm b blue', 'start');
      s += text(312, 250, 'water follows', 'xs b', 'start') + text(312, 272, 'sodium in', 'xs b', 'start');
      s += text(312, 300, 'membrane holds', 'xs b', 'start');
      // water crossing in, on the left side
      s += flat('water', [160, 200].map(deg => { const aa = deg * Math.PI / 180, far = r + 40, near = r + 8; return arrowB([cx + far * Math.cos(aa), cy + far * Math.sin(aa)], [cx + near * Math.cos(aa), cy + near * Math.sin(aa)], 3) + at(DROP, cx + (far + 12) * Math.cos(aa), cy + (far + 12) * Math.sin(aa)); }).join(''));
      return s;
    },
    label: 'A cell short of oxygen, drawn over a dashed outline of its normal size. Blue arrows show water moving in; the cell swells past its outline while its membrane stays whole. The damage bar stays short of the point of no return.',
  },
  coagulative: {
    set: { stress: 'ischemia', time: 1 }, title: 'Low oxygen that goes on', memPart: 'membrane outline',
    stages: [[0, 'oxygen falls'], [0.45, 'past the point of no return'], [0.6, 'membrane breaks, nucleus fades']],
    words(m, r) {
      const { cx, cy } = CELL;
      let s = text(312, 70, 'outline kept', 'sm b blue', 'start') + arrowB([318, 80], [cx + r * 0.7, cy - r * 0.68], 3);
      s += text(312, 196, '↓ nucleus', 'sm b blue', 'start') + text(312, 218, 'fades away', 'sm b blue', 'start') + arrowB([306, 206], [cx + 6, cy + 4], 3);
      s += text(16, 334, 'contents leak out', 'sm b blue', 'start');
      return s;
    },
    label: 'A cell after prolonged low oxygen, over a dashed outline of its normal size. Its swollen outline is kept, but the membrane is broken into dashes, small diamonds of its contents have leaked out on the left, and its nucleus has faded away. The damage bar is past the point of no return.',
  },
  liquefactive: {
    set: { stress: 'infection', time: 1 }, title: 'A bacterial infection',
    stages: [[0, 'the infection'], [0.45, 'past the point of no return'], [0.6, 'enzymes digest the cell']],
    words(m) {
      let s = text(312, 70, '↓ outline', 'sm b blue', 'start') + text(312, 92, 'dissolves', 'sm b blue', 'start');
      s += arrowB([318, 102], [CELL.cx + 70, CELL.cy - 60], 3);
      s += text(312, 214, 'digested into', 'xs b', 'start') + text(312, 236, 'a liquid (pus)', 'xs b', 'start');
      s += `<g ${fade(m.inflammation * 2)}>${text(16, 84, 'neutrophils', 'xs b', 'start')}</g>`;
      return s;
    },
    label: 'An infected cell over a dashed outline of its normal size. Its lysosomes open, its membrane breaks and its outline dissolves into a creamy liquid, while neutrophils, white cells with lobed nuclei, gather around it. The damage bar is past the point of no return.',
  },
  apoptosis: {
    set: { stress: 'apoptosis', time: 1 }, title: 'A death signal', nucPart: 'nucleus chromatin',
    stages: [[0, 'caspases switch on'], [0.4, 'chromatin condenses'], [0.6, 'blebs and pieces'], [0.85, 'a phagocyte eats them']],
    words() {
      let s = text(312, 70, 'membrane blebs,', 'sm b blue', 'start') + text(312, 92, 'stays closed', 'sm b blue', 'start');
      s += arrowB([318, 102], [CELL.cx + 72, CELL.cy - 52], 3);
      s += text(312, 196, 'chromatin', 'sm b blue', 'start') + text(312, 218, 'condenses,', 'sm b blue', 'start') + text(312, 240, 'DNA breaks up', 'sm b blue', 'start');
      s += arrowB([306, 214], [CELL.cx + 22, CELL.cy + 2], 3);
      s += text(16, 232, 'a phagocyte', 'xs b', 'start') + text(16, 254, 'eats the pieces', 'xs b', 'start');
      s += text(312, 300, 'nothing spills', 'xs b', 'start');
      return s;
    },
    label: 'A cell receiving a death signal, over a dashed outline of its normal size. Its chromatin condenses into dark beads, its membrane bulges into blebs but stays closed, and small closed pieces bud off and are eaten by a phagocyte at lower left. Nothing spills. The damage bar fills, but ATP stays normal.',
  },
  radicals: {
    set: { stress: 'radicals', time: 1 }, title: 'More free radicals than defenses',
    stages: [[0, 'radicals rise'], [0.3, 'defenses used up'], [0.6, 'membrane fails']],
    words(m) {
      let s = text(312, 70, 'radicals', 'sm b blue', 'start') + text(312, 92, 'outrun the', 'sm b blue', 'start') + text(312, 114, 'defenses', 'sm b blue', 'start');
      s += `<g ${fade(m.damage * 3)}>${text(312, 214, 'membrane', 'xs b', 'start')}${text(312, 236, 'damaged', 'xs b', 'start')}</g>`;
      s += `<g ${fade(m.leak * 2)}>${text(16, 334, 'contents leak out', 'xs b', 'start')}</g>`;
      return s;
    },
    label: 'A cell over a dashed outline of its normal size, making more free radicals than its peroxisome and antioxidants can neutralize. Red sparks roam inside, the antioxidants are used up, red marks of oxidative damage gather on the membrane, and at the end the membrane fails and contents leak. The damage bar passes the point of no return.',
  },
};
// t to model settings: the stress builds over the first third (so t = 0 is the normal cell), and its time runs on
function settingsAt(c, t) {
  const sTime = c.set.time * ease.inOut(span(t, 0.08, 0.92));
  return { stress: c.set.stress, strength: ease.inOut(span(t, 0.02, 0.32)), time: sTime, defenses: 0.6 };
}
function changeScene(kind) {
  const c = CHANGE[kind];
  return {
    duration: 5200, stages: c.stages,
    render(t) {
      const m = solve(settingsAt(c, t), anchors), r = drawnR(m.swell);
      let b = modelArt(m, { cells: kind === 'liquefactive' || kind === 'apoptosis', memPart: c.memPart, nucPart: c.nucPart });
      b += text(16, 30, c.title, 'xs muted', 'start');
      b += `<g ${fade(span(t, 0.55, 0.85))}>${c.words(m, r)}</g>`;
      return { svg: svg(c.label, b, { h: PIC_H }), readout: readout(compareRows(m)) };
    },
  };
}

/* ---------- Step 1: a living cell ---------- */
function cellStill() {
  const cx = 168, cy = 208, r = 118;
  let b = cellArt({ cx, cy, r, base: r });
  const p = ([ux, uy]) => [cx + ux * r, cy + uy * r * 0.96];
  const L = (y, words, tgt) => text(318, y, words, 'sm b', 'start') + leader([310, y - 6], tgt);
  const a = -0.95;
  b += L(62, 'plasma membrane', [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.96]);
  // only the terms step 1's caption defines are named here; lysosomes and the peroxisome are named in steps 4 and 5
  b += L(152, 'mitochondrion', p(ORG.mito[0]));
  b += L(252, 'nucleus', [cx - 0.05 * r + 14, cy + 0.02 * r + 20]);
  b += L(342, 'cytoplasm', [cx - 0.15 * r, cy + 0.8 * r * 0.96]);
  return b;
}

/* ---------- Step 2: oxygen in, ATP out ---------- */
const RBC = `<ellipse rx="7" ry="11" fill="${P.rbc.rim}" stroke="${P.rbc.line}" stroke-width="1.1"/><ellipse rx="3.4" ry="6" fill="${P.rbc.base}"/>`;
function energyPicture(t) {
  let b = '';
  // a capillary on the left, blood running down it
  b += `<rect x="20" y="40" width="44" height="340" rx="10" fill="${P.oxy.base}" stroke="${P.oxy.line}" stroke-width="1.6"/>`;
  for (let i = 0; i < 6; i++) b += at(RBC, 42, 40 + ((i / 6 + t) % 1) * 340);
  // the cell: membrane down its left edge, cytoplasm to the right
  b += `<path d="M96 30 Q86 210 96 390 H470 V30 Z" fill="${P.cytoplasm.base}"/>${memPaths('M96 30 Q86 210 96 390', 0, 6)}`;
  // a large mitochondrion
  const MX = 290, MY = 200, L = 200, H = 92;
  const cr = Array.from({ length: 7 }, (_, j) => { const xx = MX - L / 2 + (j + 1) * L / 8; return `M${f(xx)} ${f(MY - H / 2 + 6)} Q${f(xx + 10)} ${f(MY)} ${f(xx)} ${f(MY + H / 2 - 6)}`; }).join(' ');
  b += `<g data-part="mito"><rect x="${MX - L / 2}" y="${MY - H / 2}" width="${L}" height="${H}" rx="${H / 2}" fill="${P.mito.hi}" stroke="${P.mito.line}" stroke-width="1.8"/><rect x="${MX - L / 2 + 5}" y="${MY - H / 2 + 5}" width="${L - 10}" height="${H - 10}" rx="${H / 2 - 5}" fill="${P.mito.base}"/><path d="${cr}" fill="none" stroke="${P.mito.lo}" stroke-width="2" stroke-linecap="round"/></g>`;
  // oxygen and glucose travel in; ATP comes out of the right end
  const lanes = [[O2, 'o2', 112, 0], [O2, 'o2', 112, 0.5], [SUGAR, 'glucose', 288, 0.25], [SUGAR, 'glucose', 288, 0.75]];
  for (const [g, part, y0, ph] of lanes) {
    const k = (t + ph) % 1, x = lerp(60, MX - L / 2 + 14, ease.inOut(k)), y = lerp(y0, MY + (y0 < MY ? -18 : 18), ease.inOut(k));
    b += flat(part, at(g, x, y), fade(Math.min(1, (1 - k) * 4)));
  }
  for (let i = 0; i < 3; i++) {
    const k = (t + i / 3) % 1, x = lerp(MX + L / 2 - 20, 440, ease.out(k)), y = lerp(MY, [120, 200, 282][i], ease.out(k));
    b += `<g ${fade(Math.min(1, k * 5))}>${at(ATP, x, y)}</g>`;
  }
  b += text(16, 26, 'blood', 'xs b', 'start');
  b += text(110, 86, 'oxygen', 'xs b', 'start');
  b += text(110, 330, 'glucose', 'xs b', 'start');
  b += text(MX, MY + H / 2 + 30, 'mitochondrion', 'sm b');
  b += text(456, 84, 'ATP out', 'sm b', 'end');
  return b;
}

/* ---------- Step 3: the sodium-potassium pump ---------- */
const MEM_Y = 196;
const NA_OUT = [[40, 70], [96, 110], [150, 64], [60, 150], [330, 150], [380, 100], [440, 150], [120, 160], [300, 92]];
const K_IN = [[60, 260], [130, 300], [60, 340], [340, 330], [400, 280], [440, 340], [150, 360]];
const DROPS = [[200, 60], [250, 130], [420, 60], [30, 110]];
function pumpPicture(t) {
  let b = `<rect x="16" y="40" width="448" height="${MEM_Y - 52}" fill="${P.space.ecf}"/><rect x="16" y="${MEM_Y + 12}" width="448" height="${388 - MEM_Y - 12}" fill="${P.cytoplasm.base}"/>`;
  b += bilayer({ x1: 16, y1: MEM_Y, x2: 464, y2: MEM_Y, clear: [[224, 30]] }).svg;
  for (const [x, y] of NA_OUT) b += at(NA, x, y);
  for (const [x, y] of K_IN) b += at(K, x, y);
  for (const [x, y] of DROPS) b += at(DROP, x, y);
  b += transporter({ kind: 'pump', phase: t, atp: true, x: 240, y: MEM_Y, s: 1.5, parts: { pump: 'pump' } }).svg;
  b += text(16, 28, 'outside the cell', 'sm b', 'start');
  b += text(16, 404, 'inside the cell', 'sm b', 'start');
  b += text(464, 28, 'sodium pushed out', 'sm b amber', 'end');
  b += text(464, 404, 'potassium brought in', 'sm b green', 'end');
  b += text(320, 252, 'ATP spent', 'xs b', 'start') + leader([314, 246], [262, 248]);
  return b;
}

/* ---------- Step 4: lysosomes ---------- */
const LENS = { x: 344, y: 206, r: 104 };
function lysosomeStill() {
  const cx = 112, cy = 206, r = 84;
  let b = cellArt({ cx, cy, r, base: 78 });
  const [lx, ly] = [cx + ORG.lyso[0][0] * r, cy + ORG.lyso[0][1] * r * 0.96];
  // the lens: a lysosome close up
  const { x, y, r: R } = LENS;
  b += `<path d="M${f(lx)} ${f(ly - 7)} L${f(x - 20)} ${f(y - R + 2)} M${f(lx)} ${f(ly + 7)} L${f(x - 20)} ${f(y + R - 2)}" stroke="${P.space.lensRim}" stroke-width="1.25" stroke-dasharray="4 3"/>`;
  b += `<circle cx="${x}" cy="${y}" r="${R}" fill="${P.ui.paper}" stroke="${P.space.lensRim}" stroke-width="1.5"/>`;
  b += `<g data-part="lysosome"><circle cx="${x}" cy="${y}" r="74" fill="${P.protein2.hi}" fill-opacity=".55" stroke="${P.protein2.line}" stroke-width="2.4"/></g>`;
  // a worn-out mitochondrion, half digested
  b += `<g opacity=".7">${mitoG(x + 4, y + 4, -20, 2.1, 0, 'worn')}</g>`;
  const EN = [[x - 44, y - 30], [x + 40, y - 40], [x - 46, y + 30], [x + 46, y + 30], [x, y - 52], [x - 6, y + 52]];
  b += EN.map(([ex, ey]) => enzyme({ x: ex, y: ey, s: 0.36, state: 'active' }).svg).join('');
  b += text(x, 40, 'one lysosome, close up', 'sm b');
  b += text(cx, 330, 'a cell', 'xs b');
  b += text(196, 382, 'digestive enzymes', 'xs b', 'start') + leader([190, 376], [x - 46, y + 38]);
  b += text(464, 330, 'worn-out part', 'xs b', 'end') + text(464, 352, 'being digested', 'xs b', 'end') + leader([400, 318], [x + 22, y + 14]);
  return b;
}

/* ---------- Step 5: free radicals and the defenses ---------- */
function defensesPicture(t) {
  let b = `<rect x="16" y="40" width="448" height="318" rx="16" fill="${P.cytoplasm.base}" stroke="${P.cytoplasm.line}" stroke-width="1.2"/>`;
  b += mitoG(118, 196, 0, 3.4);
  const PX = 356, PY = 136;
  b += peroxG(PX, PY, 4.2);
  const AO = [[312, 286], [372, 300], [428, 266]];
  const targets = [[PX - 30, PY], [PX - 20, PY + 24], ...AO.map(([x, y]) => [x - 12, y - 6])];
  b += AO.map(([x, y], i) => { const k = (t * 1.5 + i / 3 + 0.5) % 1; return `<g transform="translate(${x} ${y}) scale(1.6)">${k > 0.5 && k < 0.8 ? SPENT : ANTIOX}</g>`; }).join('');
  // radicals leave the mitochondrion and are caught: each turns into harmless water at its target
  targets.forEach(([tx, ty], i) => {
    const k = (t * 1.5 + i / targets.length) % 1, e = ease.inOut(span(k, 0, 0.6));
    const x = lerp(170, tx, e), y = lerp(196 + (i - 2) * 10, ty, e);
    if (k < 0.62) b += at(SPARK, x, y);
    else b += `<g ${fade(1 - span(k, 0.85, 1))}>${at(DROP, tx, ty)}</g>`;
  });
  b += text(118, 252, 'mitochondrion', 'xs b');
  b += text(PX + 46, 92, 'peroxisome', 'sm b', 'end');
  b += text(370, 344, 'antioxidants', 'sm b');
  b += at(SPARK, 30, 386) + text(46, 392, 'free radical', 'xs b', 'start');
  b += at(DROP, 250, 386) + text(266, 392, 'neutralized', 'xs b', 'start');
  return b;
}

/* ---------- Step 6: from stress to injury ---------- */
const ZONES = [[20, 112, 'normal'], [112, 192, 'adapts'], [192, 292, 'reversible', 'injury'], [292, 392, 'irreversible', 'injury'], [392, 460, 'cell', 'death']];
function stressStill() {
  let b = text(240, 32, 'low oxygen · infection · heat · radiation', 'xs b');
  b += arrowK([40, 96], [456, 96], 2.5) + text(40, 84, 'the stress grows or lasts longer', 'xs muted', 'start');
  const tones = [P.ui.paper, P.ui.paper, '#e4e9fb', P.ui.redWash, P.ui.redWash];
  let track = '';
  ZONES.forEach(([x0, x1], i) => { track += `<rect x="${x0}" y="224" width="${x1 - x0}" height="18" fill="${tones[i]}" stroke="${P.ui.rule}" stroke-width="1.2"/>`; });
  b += track;
  // a small cell for each stretch of the road
  const icon = (x, st) => cellArt({ cx: x, cy: 168, r: st.r || 26, base: 26, ...st });
  b += icon(66, {}) + icon(152, { r: 31 });
  b += icon(242, { r: 33 });
  b += icon(342, { r: 34, gaps: 1, nucFade: 0.7 }) + leakArt(342, 168, 34, 0.5, 0.45);
  b += `<g opacity=".6">${icon(426, { r: 22, gaps: 1, nucFade: 1, fade: 0.5 })}</g>`;
  ZONES.forEach(([x0, x1, a, c]) => { b += text((x0 + x1) / 2, 268, a, 'xs b'); if (c) b += text((x0 + x1) / 2, 290, c, 'xs b'); });
  b += `<g data-part="injury"><path d="M196 316 V326 H388 V316" fill="none" stroke="${INK}" stroke-width="1.8"/>${text(292, 354, 'cell injury', 'sm b')}</g>`;
  b += text(152, 316, 'Lesson 36', 'xs muted');
  return b;
}

/* ---------- Step 7: too little oxygen, too little ATP ---------- */
function hypoxiaPicture(t) {
  const e = ease.inOut(span(t, 0.1, 0.8)), m = solve({ stress: 'ischemia', strength: e, time: 0 }, anchors);
  let b = '';
  // an artery across the top, a plaque narrowing it
  b += `<rect x="16" y="56" width="330" height="50" rx="12" fill="${P.oxy.base}" stroke="${P.artery.line}" stroke-width="5"/>`;
  const ph = 4 + 34 * e;
  b += `<g data-part="plaque"><path d="M120 54 Q170 ${f(54 + ph)} 220 54 Z" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-width="1.6"/><path d="M130 108 Q170 ${f(108 - ph * 0.7)} 210 108 Z" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-width="1.6"/></g>`;
  // the cell, and oxygen arriving from the artery: fewer as the flow falls
  const cx = 180, cy = 262, r = 74;
  b += cellArt({ cx, cy, r, base: 74 });
  const nO = Math.round(5 * (1 - e));
  let ox = '';
  for (let i = 0; i < 5; i++) {
    const k = (t * 2 + i / 5) % 1, x = 250 + i * 18 - 40 * k, y = lerp(122, cy - r * 0.5, k);
    if (i < nO) ox += at(O2, x, y);
  }
  b += flat('o2', ox);
  // the ATP gauge
  const gx = 392, gy0 = 120, gh = 220, h = gh * m.atp;
  b += `<rect x="${gx}" y="${gy0}" width="44" height="${gh}" rx="8" fill="${P.ui.paper}" stroke="${P.ui.rule}" stroke-width="1.5"/>`;
  b += `<rect data-part="atp" x="${gx}" y="${f(gy0 + gh - h)}" width="44" height="${f(h)}" rx="8" fill="${P.po4.base}"/>`;
  b += `<g data-ghost="normal">${artGhost(`M${gx - 6} ${gy0} H${gx + 50}`)}</g>`;
  b += text(gx + 22, 104, 'ATP', 'sm b');
  b += text(gx + 22, 372, `${pct(m.atp)} of normal`, 'xs b');
  if (e > 0.3) b += `<g ${fade(span(t, 0.4, 0.7))}>${arrowB([gx - 14, gy0 + 20], [gx - 14, f(gy0 + gh - h - 4)], 3)}${text(gx - 22, gy0 + 64, 'falls', 'sm b blue', 'end')}</g>`;
  b += text(16, 30, 'artery', 'xs b', 'start');
  b += text(356, 30, 'narrowed by a plaque', 'xs b', 'end');
  b += text(16, 140, 'less oxygen', 'xs b', 'start');
  b += text(16, 162, 'reaches the cell', 'xs b', 'start');
  return b;
}

/* ---------- Step 8: the point of no return ---------- */
const GR = { x0: 70, x1: 450, y0: 320, y1: 70 };
const gx = u => lerp(GR.x0, GR.x1, u), gy = v => lerp(GR.y0, GR.y1, v);
function thresholdPicture(t) {
  const yT = gy(THRESHOLD);
  let b = `<g data-part="reversible"><rect x="${GR.x0}" y="${f(yT)}" width="${GR.x1 - GR.x0}" height="${f(GR.y0 - yT)}" fill="#e4e9fb"/>${text(GR.x0 + 10, yT + 24, 'reversible', 'xs b', 'start')}</g>`;
  b += `<g data-part="irreversible"><rect x="${GR.x0}" y="${GR.y1}" width="${GR.x1 - GR.x0}" height="${f(yT - GR.y1)}" fill="${P.ui.redWash}" fill-opacity=".7"/>${text(GR.x0 + 10, GR.y1 + 24, 'irreversible', 'xs b', 'start')}</g>`;
  b += `<path d="M${GR.x0} ${f(yT)} H${GR.x1}" stroke="${INK}" stroke-width="2" stroke-dasharray="7 5"/>`;
  b += text(GR.x1, yT - 8, 'point of no return', 'xs b', 'end');
  b += `<path d="M${GR.x0} ${GR.y1 - 10} V${GR.y0} H${GR.x1 + 6}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
  b += text(GR.x0, GR.y1 - 20, 'damage', 'xs b', 'start');
  b += text(GR.x1, GR.y0 + 24, 'time', 'xs muted', 'end');
  // the model at full strength: damage = time while the stress lasts. Removed at 40%: back to none.
  const u = ease.inOut(span(t, 0.05, 0.95));
  const goOn = [[0, 0], [u, u]];
  const early = u <= 0.4 ? [[0, 0], [u, u]] : [[0, 0], [0.4, 0.4], [u, Math.max(0, 0.4 - (u - 0.4))]];
  // the two stories share their first stretch, so the green one is drawn just beside the red one
  const line = (pts, col, dy = 0) => `<path d="M${pts.map(([a, v]) => `${f(gx(a) + dy * 0.6)} ${f(gy(v) + dy)}`).join(' L')}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  b += line(goOn, P.ui.red, -2.5) + line(early, P.ui.green, 2.5);
  b += `<g ${fade(span(t, 0.35, 0.45))}><path d="M${f(gx(0.4))} ${f(gy(0.4) - 10)} V${f(gy(0.4) - 34)}" stroke="${P.ui.green}" stroke-width="1.6"/>${text(gx(0.4), gy(0.4) - 42, 'stress removed', 'xs b green')}</g>`;
  b += `<path d="M16 364 H44" stroke="${P.ui.green}" stroke-width="4"/>` + text(52, 370, 'removed early: the cell recovers', 'xs b', 'start');
  b += `<path d="M16 394 H44" stroke="${P.ui.red}" stroke-width="4"/>` + text(52, 400, 'stress goes on: the cell dies', 'xs b', 'start');
  return b;
}

/* ---------- Step 9: two ways to die ---------- */
function twoWaysStill() {
  let b = `<path d="M240 20 V340" stroke="${P.ui.rule}" stroke-width="1.5"/>`;
  b += text(124, 34, 'necrosis', 'lg');
  b += text(356, 34, 'apoptosis', 'lg');
  b += flat('necrosis', cellArt({ cx: 124, cy: 168, r: 72, base: 62, gaps: 0.9, nucFade: 0.5, mitoSwell: 1 }) + leakArt(124, 168, 72, 0.7));
  b += flat('inflammation', neutroG(36, 272) + neutroG(204, 280));
  let apo = cellArt({ cx: 352, cy: 160, r: 58, base: 62, bleb: 1, condense: 1, frag: 0.6 });
  [[300, 248], [330, 262]].forEach(([x, y]) => { apo += `<circle cx="${x}" cy="${y}" r="12" fill="${P.cytoplasm.base}"/>${memPaths(circleD(x, y, 12), 0, 4)}<circle cx="${x + 2}" cy="${y}" r="4" fill="${P.nucleolus.base}"/>`; });
  b += flat('apoptosis', apo + phagoG(420, 272, 0.9, 0.6));
  b += text(124, 330, 'swells, bursts, spills', 'xs b');
  b += text(124, 354, 'inflammation follows', 'xs b red');
  b += text(356, 330, 'closed pieces, eaten', 'xs b');
  b += text(356, 354, 'no significant', 'xs b green') + text(356, 376, 'inflammation', 'xs b green');
  return b;
}

/* ---------- Step 10: caspases ---------- */
function caspasePicture(t) {
  const on = ease.inOut(span(t, 0.2, 0.5)), cut = ease.inOut(span(t, 0.55, 0.85));
  let b = `<rect x="16" y="98" width="448" height="300" fill="${P.cytoplasm.base}"/>`;
  b += bilayer({ x1: 16, y1: 86, x2: 464, y2: 86, clear: [[94, 14]] }).svg;
  // extrinsic: a death signal binds a receptor in the membrane
  const lig = lerp(30, 58, ease.inOut(span(t, 0, 0.2)));
  b += `<g data-part="extrinsic"><rect x="102" y="66" width="16" height="48" rx="6" fill="${P.protein.base}" stroke="${P.protein.line}" stroke-width="1.4"/><circle cx="110" cy="${f(lig)}" r="9" fill="${P.tnf.base}" stroke="${P.tnf.line}" stroke-width="1.4"/>${arrowK([118, 120], [216, 192])}</g>`;
  // intrinsic: badly damaged DNA in the nucleus
  b += flat('intrinsic', `${nucleus({ r: 38, x: 96, y: 296 }).svg}<path d="M84 284 l20 20 m0 -20 l-20 20" stroke="${P.ui.red}" stroke-width="3.5" stroke-linecap="round"/>${arrowK([138, 284], [214, 236])}`);
  // caspases, off then on
  const CS = [[244, 210], [284, 232], [252, 250]];
  b += flat('caspase', CS.map(([x, y]) => enzyme({ x, y, s: 0.5, state: on > 0.5 ? 'active' : 'zymogen', glow: on }).svg).join(''));
  b += `<g ${fade(on)}>${at(ATP, 318, 186)}</g>`;
  // targets: the scaffold (filaments) and the DNA
  const fil = [[350, 130, 450, 150], [360, 170, 452, 130], [372, 118, 400, 190]];
  b += fil.map(([x1, y1, x2, y2]) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, g = 7 * cut, ux = (x2 - x1), uy = (y2 - y1), L = Math.hypot(ux, uy); return `<path d="M${x1} ${y1} L${f(mx - ux / L * g)} ${f(my - uy / L * g)} M${f(mx + ux / L * g)} ${f(my + uy / L * g)} L${x2} ${y2}" stroke="${P.protein.line}" stroke-width="3" stroke-linecap="round"/>`; }).join('');
  const dna = Array.from({ length: 4 }, (_, i) => { const x = 360 + i * 22 + (i - 1.5) * 10 * cut; return `<path d="M${f(x)} 300 q5.5 -8 11 0 t11 0" fill="none" stroke="${P.nucleolus.base}" stroke-width="3"/>`; }).join('');
  b += dna;
  b += `<g ${fade(on)}>${arrowK([304, 214], [348, 166])}${arrowK([300, 246], [352, 290])}</g>`;
  b += text(16, 36, 'death signal from outside', 'xs b', 'start');
  b += text(20, 164, 'extrinsic', 'sm b', 'start');
  b += text(140, 372, 'intrinsic: DNA damage', 'xs b', 'start');
  b += text(266, 290, 'caspases', 'sm b');
  b += `<g ${fade(on)}>${text(340, 192, 'ATP', 'xs b', 'start')}</g>`;
  b += `<g ${fade(cut)}>${text(464, 116, 'scaffold cut', 'xs b blue', 'end')}${text(464, 338, 'DNA chopped', 'xs b blue', 'end')}</g>`;
  return b;
}

/* ---------- Step 11: what leaks out shows in the blood ---------- */
function markersPicture(t) {
  const e = ease.inOut(span(t, 0.1, 0.9));
  const cx = 130, cy = 196, r = 84;
  let b = cellArt({ cx, cy, r, base: 78, gaps: 1, nucFade: 0.6 });
  // a capillary on the right of the cell; the leaked proteins flow into it
  b += `<rect x="290" y="30" width="56" height="340" rx="14" fill="${P.plasma.base}" stroke="${P.capillary.line}" stroke-width="4"/>`;
  for (let i = 0; i < 3; i++) b += at(RBC, 318, 60 + ((i / 3 + t * 0.6) % 1) * 290);
  let m = '';
  for (let i = 0; i < 9; i++) {
    const k = clamp(e * 1.6 - i * 0.07, 0, 1), y0 = cy - 60 + i * 15, x = lerp(cx + r - 10, 318 + (i % 2 ? 9 : -9), k), y = lerp(y0, y0 + 30 * k, k);
    if (k > 0) m += at(BIT, x, y);
  }
  b += `<g data-part="marker">${m}</g>`;
  // the level in the blood
  const gx = 400, gy0 = 80, gh = 230, lvl = 0.06 + 0.84 * e;
  b += `<rect x="${gx}" y="${gy0}" width="40" height="${gh}" rx="8" fill="${P.ui.paper}" stroke="${P.ui.rule}" stroke-width="1.5"/>`;
  b += `<rect data-part="marker" x="${gx}" y="${f(gy0 + gh * (1 - lvl))}" width="40" height="${f(gh * lvl)}" rx="8" fill="${P.protein.base}"/>`;
  b += `<g data-ghost="normal">${artGhost(`M${gx - 6} ${f(gy0 + gh * 0.94)} H${gx + 46}`)}</g>`;
  if (e > 0.2) b += `<g ${fade(span(t, 0.3, 0.6))}>${arrowB([gx - 12, gy0 + gh - 30], [gx - 12, f(gy0 + gh * (1 - lvl) + 6)], 3)}</g>`;
  b += text(gx + 20, 60, 'in the blood', 'xs b');
  b += text(gx + 20, 340, 'rises', 'sm b blue');
  b += text(16, 30, 'a dying cell', 'xs b', 'start');
  b += text(318, 20, 'capillary', 'xs b');
  b += text(16, 380, 'heart muscle: troponin, CK-MB', 'xs b', 'start');
  b += text(16, 404, 'liver: ALT', 'xs b', 'start');
  return b;
}

/* ---------- Scenes, one per step kind ---------- */
const still = (label, draw, h) => () => svg(label, draw(), { h });
const scenes = {
  cell: still('A round cell drawn in section: a golden plasma membrane around pale cytoplasm, a blue-grey nucleus in the middle, orange bean-shaped mitochondria and a few other small round organelles. Leaders name the plasma membrane, a mitochondrion, the nucleus and the cytoplasm.', cellStill, 400),
  energy: { duration: 4000, loop: true, rest: 0.4, render: t => svg('Blood runs down a capillary on the left. Oxygen and glucose molecules travel from it into a cell and on into a large mitochondrion, and small ATP molecules stream out of the mitochondrion\'s right end into the cell.', energyPicture(t), { h: 400 }) },
  pump: { duration: 3600, loop: true, rest: 0.25, render: t => svg('A membrane with the outside of the cell above and the inside below. A sodium-potassium pump in the membrane rocks back and forth, spending ATP at its lower head, pushing amber sodium particles out and green potassium particles in. Water drops sit outside with the sodium.', pumpPicture(t), { h: 412 }) },
  lysosome: still('A cell on the left with small lavender lysosomes. A lens on the right shows one lysosome close up: a sealed bag holding digestive enzymes around a worn-out mitochondrion that is being digested.', lysosomeStill, 404),
  defenses: { duration: 4400, loop: true, rest: 0.3, render: t => svg('Inside a cell, a mitochondrion on the left gives off a few free radicals, red-edged sparks. They travel to a peroxisome and to green antioxidants on the right and are turned into harmless water drops.', defensesPicture(t), { h: 404 }) },
  stress: still('A road from left to right as the stress grows or lasts longer, with a small cell drawn on each stretch: a normal cell, a larger adapted cell, a swollen cell in reversible injury, a broken leaking cell in irreversible injury, and a faded dead cell. A bracket marks reversible and irreversible injury together as cell injury.', stressStill, 366),
  hypoxia: { duration: 4200, render: t => svg('An artery across the top narrows as a yellow plaque grows in its wall. Fewer oxygen molecules reach the cell below, and a gauge of the cell\'s ATP falls below its dashed normal line to a fifth of normal.', hypoxiaPicture(t), { h: 384 }) },
  threshold: { duration: 4600, render: t => svg('A graph of damage against time, split by a dashed line marked point of no return into a reversible zone below and an irreversible zone above. A green line rises while the stress lasts, then falls back to no damage when the stress is removed early. A red line keeps rising past the point of no return.', thresholdPicture(t), { h: 410 }) },
  twoways: still('Two panels. Left, necrosis: a swollen cell with a broken membrane spills its contents, and two neutrophils come in, marking inflammation. Right, apoptosis: a cell with a condensed, broken-up nucleus and a blebbing but closed membrane; closed pieces have budded off and a phagocyte is eating them, with no significant inflammation.', twoWaysStill, 390),
  caspases: { duration: 4600, render: t => svg('Inside a cell, a death signal binds a receptor in the membrane (the extrinsic pathway) and badly damaged DNA in the nucleus (the intrinsic pathway) both point to a cluster of caspase enzymes, which switch on beside an ATP molecule and then cut the cell\'s scaffold filaments and chop its DNA into pieces.', caspasePicture(t), { h: 400 }) },
  markers: { duration: 4400, render: t => svg('A dying cell with a broken membrane on the left. Small protein diamonds leak out of it into a capillary, and a gauge of their level in the blood rises above its dashed normal line. A key notes troponin and CK-MB from heart muscle and ALT from liver.', markersPicture(t), { h: 412 }) },
  reversible: changeScene('reversible'),
  coagulative: changeScene('coagulative'),
  liquefactive: changeScene('liquefactive'),
  apoptosis: changeScene('apoptosis'),
  radicals: changeScene('radicals'),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ stress: $('#stress'), strength: $('#strength'), time: $('#time'), defenses: $('#defenses'), removed: $('#removed') });
function settings() {
  const u = ui();
  return { stress: u.stress.value, strength: +u.strength.value / 100, time: +u.time.value / 100, defenses: +u.defenses.value / 100, removed: u.removed.checked };
}
const model = () => solve(settings(), anchors);
const stressName = () => $('#stress').selectedOptions[0]?.textContent || '';
function pictureLabel(m) {
  return `The teaching model's cell, ${m.verdict}, drawn over a dashed outline of its normal size. Compared with normal: ${describe(m)}.`;
}
function renderExplore() {
  const u = ui(), m = model();
  $('#explore-visual').innerHTML = svg(pictureLabel(m), modelArt(m), { h: PIC_H }) + readout(compareRows(m));
  $('#strength-out').textContent = `${u.strength.value}%`;
  $('#time-out').textContent = `${u.time.value}% of the run`;
  $('#defenses-out').textContent = u.defenses.disabled ? 'only for free radicals' : `${u.defenses.value}%`;
  const rows = [['Damage', `${pct(m.damage)} (point of no return at ${pct(THRESHOLD)})`], ['ATP', `${pct(m.atp)} of normal`], ['Cell size', `${pct(m.swell)} of normal`], ['Membrane intact', pct(m.membrane)], ['Contents spilled', pct(m.leak)], ['Inflammation', m.inflammation < 0.02 ? 'none' : m.inflammation < 0.5 ? 'starting' : 'strong'], ['ALT, read as a liver cell', m.values.alt == null ? 'not shown (the reference file did not load)' : `${Math.round(m.values.alt)} IU/L (illustrative)`]];
  if (m.stress === 'radicals') rows.splice(1, 0, ['Free radicals made', `${pct(m.ros)} of the scale, defenses catch up to ${pct(m.defenses)}`]);
  if (m.death === 'apoptosis') rows.splice(1, 0, ['Caspases', m.caspase > 0.01 ? `${pct(m.caspase)} switched on` : 'off']);
  let html = `<b>${esc(stressName())}: ${esc(m.verdict)}.</b> ` + rows.map(([k, v]) => `${k}: ${v}`).join(' · ') + '.';
  if (u.removed.checked && m.stress !== 'none') html += m.recovered ? ' The stress was taken away before the point of no return, so the cell recovered.' : ' The stress was taken away too late: past the point of no return the cell dies anyway.';
  else if (m.stress === 'none') html += ' Choose a stress, then raise how long it lasts.';
  $('#model-results').innerHTML = html;
}
function syncControls() { const u = ui(); u.defenses.disabled = u.stress.value !== 'radicals'; }
function wireExplore() {
  const u = ui();
  u.stress.addEventListener('change', () => { syncControls(); if (+u.time.value === 0 && u.stress.value !== 'none') u.time.value = 50; selectedState = 'custom'; update(); });
  for (const el of [u.strength, u.time, u.defenses]) el.addEventListener('input', () => { selectedState = 'custom'; update(); });
  u.removed.addEventListener('change', () => { selectedState = 'custom'; update(); });
  $('#reset').addEventListener('click', () => applyState('baseline'));
}

/* ---------- Clinical values ---------- */
let cv = null, selectedState = 'baseline';
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
function scaleFor(v) {
  // an upper figure only: the bar starts at zero. A value the model moves runs to the model's highest reading
  // (with a little room), so the marker never stops at the edge while the model value still changes.
  if (v.low == null && v.high != null) {
    const top = v.modelKey === 'alt' && anchors ? altMax(anchors) * 1.05 : 0;
    return [0, Math.max(v.high * 2, top)];
  }
  const lo = v.low ?? v.typical, hi = v.high ?? v.typical, sp = hi - lo || Math.abs(hi) * 0.4;
  const pad = v.low != null && v.high != null ? sp * 1.1 : sp * 0.6;
  return [Math.max(0, lo - pad), hi + pad];   // every value here is a share or a count: none runs below zero
}
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low == null && v.high != null) return shown >= v.high ? 'above the cited typical figure' : 'below the cited typical figure';
  if (v.low != null && v.high != null) return shown < v.low ? 'below the cited range' : shown > v.high ? 'above the cited range' : 'inside the cited range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.02 ? 'close to the cited value' : rel > 0 ? 'above the cited value' : 'below the cited value';
}
function applyState(id) {
  const st = cv?.states.find(s => s.id === id), u = ui();
  // a state the model cannot simulate puts the model back to a healthy cell, as the tab then says
  const mset = st?.model || { stress: 'none', strength: 100, time: 0 };
  u.stress.value = mset.stress; u.strength.value = mset.strength ?? 100; u.time.value = mset.time ?? 0;
  u.defenses.value = mset.defenses ?? 60; u.removed.checked = false;
  syncControls();
  selectedState = id;
  update();
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}${s.model ? '' : ' (not simulated)'}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); });
  $('#clinical-time').addEventListener('input', e => { ui().time.value = e.target.value; selectedState = 'custom'; update(); });
  $('#clinical-reset').addEventListener('click', () => applyState('baseline'));
  for (const v of cv.values) {
    const pos = posOf(v), range = v.low != null && v.high != null, upper = v.low == null && v.high != null;
    const row = document.createElement('div');
    row.className = 'value-row'; row.dataset.cv = v.id;
    const left = document.createElement('div');
    left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
    left.querySelector('h3').textContent = v.label;
    const right = document.createElement('div');
    const band = range ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>`
      : upper ? `<rect class="band" x="20" y="12" width="${f(pos(v.high) - 20)}" height="22"/><path class="limit" d="M${pos(v.high)} 6 V40"/>`
      : `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
    const marker = v.modelKey ? '<line class="marker" x1="20" x2="20" y1="4" y2="42"/>' : '';
    right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}${marker}</svg><div class="key"></div>`;
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${range ? 'the cited range as a shaded band' : upper ? 'the cited upper figure, with the band below it' : 'the cited value as a tick'}${v.modelKey ? ', and a blue marker for the teaching model' : ''}`);
    const [lo, hi] = scaleFor(v);
    right.querySelector('.key').textContent = `${range || upper ? `Cited: ${v.display} ${v.unit} (shaded)` : `Cited value: ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)}${v.modelKey ? ' · blue line: model' : ''}`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `"${v.excerpt}" ${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
    row.append(left, right, cite);
    $('#value-rows').append(row);
  }
  for (const [id, citation] of Object.entries(cv.sources)) {
    const li = document.createElement('li');
    li.textContent = `[${id}] ${citation}`;
    $('#sources').append(li);
  }
  $$('#clinical select, #clinical input, #clinical button').forEach(el => { el.disabled = false; });
}
function renderClinical() {
  if (!cv) return;
  const m = model(), u = ui();
  $('#clinical-visual').innerHTML = svg(pictureLabel(m), modelArt(m), { h: PIC_H });
  $('#clinical-time').value = u.time.value;
  $('#clinical-time-label').textContent = u.stress.value === 'none' ? 'no stress' : `${u.time.value}% of the run`;
  const st = cv.states.find(s => s.id === selectedState);
  $('#clinical-state').value = st ? st.id : 'custom';
  const sim = st && !st.model ? ' The teaching model does not simulate this state; the picture shows a healthy cell.' : '';
  $('#state-summary').textContent = st ? `${st.label}: ${st.summary}${sim} Model: ${m.verdict}.` : `Custom settings (${stressName().toLowerCase()}): ${m.verdict}. No cited state matches, so no directions are shown.`;
  $('#state-evidence').innerHTML = st ? st.evidence.map(q => `<p>"${esc(q.excerpt)}" <span>${esc(q.where)} [${esc(q.source)}]</span></p>`).join('') + (st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '') : '<p>Custom settings: no cited state matches.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    if (v.modelKey) {
      const x = m.values[v.modelKey];
      row.querySelector('.reading').textContent = `Model: ${fmtV(v, x)} ${v.unit}`;
      row.querySelector('.status').textContent = `Model (read as a liver cell): ${statusFor(v, x)}`;
      const mk = row.querySelector('.marker'), px = posOf(v)(x);
      mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    } else {
      row.querySelector('.reading').textContent = `${v.display} ${v.unit}`;
      row.querySelector('.status').textContent = 'Cited figure; the one-cell model does not compute it';
    }
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = !st ? '' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : 'No direction stated by the cited sources';
    dir.classList.toggle('quiet', !d);
  }
}
function update() { renderExplore(); renderClinical(); }

/* ---------- Start ---------- */
async function load() {
  $$('#clinical select, #clinical input, #clinical button').forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    if (typeof data.modelBaseline?.alt !== 'number' || !data.values?.some(v => v.id === 'alt')) throw new Error('no ALT baseline');
    cv = data;
    anchors = anchorsFrom(cv);
    buildClinical();
  } catch (err) {
    cv = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely still run, without any ALT reading.`;
  }
  wireExplore();
  syncControls();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
