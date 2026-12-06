// Lesson 36: Cell adaptation. The kit (/lab/kit/kit.js) runs the page; this file holds the pictures, drawn
// with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - The "What changes it" pictures and both reference tabs are drawn from model.js: a heart wall and its
//     muscle cells, a bundle of skeletal muscle fibres, a thyroid follicle, and a lining patch. Each change
//     morphs from normal (t = 0) to the step's model setting (t = 1) over a dashed ghost of normal, and the
//     readout under it comes from the same model frame.
//   - Kit blue is only ever a change: an arrow, or the words that name it. Red marks harm (acid, a virus).
//   - No reference number lives in this file. The organ baselines come from clinical-values.json; if it
//     cannot load, the pictures still run and the organ readings say they are unavailable.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, fill, mix, artGhost, arrowFixed, leader, uid } from '/lab/kit/art/core.js';
import { cellBody } from '/lab/kit/art/cell.js';
import { heartIcon } from '/lab/kit/art/heart.js';
import { TISSUES, LESSON, solve, organs } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink;

/* ---------- Small helpers ---------- */
const at = (g, x, y, extra = '') => `<g transform="translate(${f(x)} ${f(y)})"${extra}>${g}</g>`;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const arrowB = (a, b, w = 3.5) => arrowFixed(a, b, { col: BLUE, w, head: { l: 10, w: 6 } });
const arrowK = (a, b, w = 2.5) => arrowFixed(a, b, { col: INK, w, head: { l: 9, w: 5 } });
function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rrect = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); return `M${f(x + r)} ${f(y)} H${f(x + w - r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)} V${f(y + h - r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)} H${f(x + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)} V${f(y + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)} Z`; };
const circleD = (x, y, r) => `M${f(x - r)} ${f(y)} A${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)} A${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)} Z`;
const nucleusE = (x, y, rx, ry, dark = 0, rot = 0) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}"${rot ? ` transform="rotate(${f(rot)} ${f(x)} ${f(y)})"` : ''} fill="${dark > 0 ? mix(P.nucleus.base, P.nucleolus.base, clamp(dark, 0, 1)) : P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1.1"/>`;
const CYTO = P.cytoplasm.base, CYTO_LINE = P.cytoplasm.line;
const pct = x => `${Math.round(Math.abs(x) * 100)}%`;

/* ---------- Muscle cells seen along their length ---------- */
// cx, cy centre; L long, T thick. mat 'skeletal' or 'myo'. bands: myofibrils across its thickness. Skeletal
// fibres keep their nuclei at the edge; heart muscle cells keep one in the centre.
function fibre(cx, cy, L, T, { mat = 'skeletal', bands = 3, central = false, part = '', stroke = null } = {}) {
  const M = P[mat], x = cx - L / 2, y = cy - T / 2, r = Math.min(T / 2, 12);
  let s = `<path d="${rrect(x, y, L, T, r)}" fill="${fill(mat)}" stroke="${stroke || M.line}" stroke-width="${stroke ? 2.2 : 1.75}"/>`;
  let str = '';
  for (let xx = x + r; xx < x + L - r; xx += 7) str += `M${f(xx)} ${f(y + 3)} V${f(y + T - 3)} `;
  s += `<path class="ax-d2" d="${str}" stroke="${M.lo}" stroke-opacity=".4" stroke-width=".9"/>`;
  let sep = '';
  for (let i = 1; i < bands; i++) { const yy = y + T * i / bands; sep += `M${f(x + r * 0.7)} ${f(yy)} H${f(x + L - r * 0.7)} `; }
  if (sep) s += `<path d="${sep}" stroke="${M.line}" stroke-opacity=".5" stroke-width="1.1"/>`;
  if (central) s += nucleusE(cx, cy, Math.min(12, L * 0.07), Math.max(2.6, Math.min(T * 0.2, 5)));
  else for (const u of [0.22, 0.7]) s += nucleusE(x + L * u, y + 4.4, 11, 3.2);
  return `<g${part ? ` data-part="${part}"` : ''}>${s}</g>`;
}

/* ---------- Linings ---------- */
// Stratified squamous lining, from the base up: row height, cell width, nucleus size. Cells flatten upward.
const SQ = [
  { h: 22, w: 24, rx: 6, ry: 6 },
  { h: 20, w: 30, rx: 6.5, ry: 5 },
  { h: 18, w: 38, rx: 6.5, ry: 4 },
  { h: 14, w: 48, rx: 6, ry: 3 },
  { h: 10, w: 60, rx: 4.5, ry: 2 },
];
const SQ_H = SQ.reduce((a, r) => a + r.h, 0);   // 84
const TOP_TINT = mix(CYTO, P.epidermis.base, 0.45);
// The disordered cells of dysplasia: rows of one height, uneven widths, big dark nuclei. Laid out once
// along the widest lining (432 wide) so they stay put from frame to frame.
const ATY_ROW = 20;
const ATY = (() => {
  const r = rng(77), rows = [];
  for (let i = 0; i < 9; i++) {
    const row = [];
    for (let x = -r() * 14; x < 440;) {
      const w = 18 + r() * 14;
      row.push({ x, w, dx: (r() - 0.5) * 5, dy: (r() - 0.5) * 3, rx: 7.5 + r() * 5, ry: 6.5 + r() * 2.5, dark: 0.85 + r() * 0.15, rot: (r() - 0.5) * 50 });
      x += w;
    }
    rows.push(row);
  }
  return rows;
})();
// xs..xs+w is the stretch drawn; ox the x the cell grid is laid from (so stretches side by side line up).
// k scales the thickness; atypia (0..1) is the share of the thickness filled with disordered cells.
function squamous(xs, w, base, { k = 1, atypia = 0, ox = xs, part = 'squamous', basalPart = null } = {}) {
  const x1 = xs + w;
  let below = 0, out = '';
  SQ.forEach((row, i) => {
    const h = row.h * k, yb = base - below, yt = yb - h, off = (i % 2) * row.w / 2;
    let cells = '';
    for (let x = ox - off; x < x1; x += row.w) {
      const a = Math.max(x, xs), z = Math.min(x + row.w, x1);
      if (z - a < 5) continue;
      cells += `<rect x="${f(a + 0.6)}" y="${f(yt + 0.6)}" width="${f(z - a - 1.2)}" height="${f(h - 1.2)}" rx="3" fill="${i === SQ.length - 1 ? TOP_TINT : CYTO}" stroke="${CYTO_LINE}" stroke-width="1.1"/>`;
      const cx = x + row.w / 2;
      if (cx > xs + 3 && cx < x1 - 3) cells += nucleusE(cx, yt + h / 2, row.rx, Math.min(row.ry * Math.sqrt(k), h / 2 - 1.5));
    }
    const p = i === 0 && basalPart ? basalPart : part;
    out += p ? `<g data-part="${p}">${cells}</g>` : cells;
    below += h;
  });
  const front = clamp(atypia, 0, 1) * SQ_H * k;
  if (front > 0.5) {
    const ATY_CYTO = mix(CYTO, P.nucleus.hi, 0.22);
    let a = `<rect x="${f(xs)}" y="${f(base - front)}" width="${f(w)}" height="${f(front)}" fill="${ATY_CYTO}"/>`;
    for (let i = 0; i * ATY_ROW < front && i < ATY.length; i++) {
      const yb = base - i * ATY_ROW, h = Math.min(ATY_ROW, front - i * ATY_ROW), yt = yb - h;
      for (const c of ATY[i]) {
        const cx0 = 24 + c.x, ca = Math.max(cx0, xs), cz = Math.min(cx0 + c.w, x1);
        if (cz - ca < 4) continue;
        a += `<rect x="${f(ca + 0.5)}" y="${f(yt + 0.5)}" width="${f(cz - ca - 1)}" height="${f(Math.max(0.5, h - 1))}" rx="2.5" fill="${ATY_CYTO}" stroke="${CYTO_LINE}" stroke-width="1.1"/>`;
        const nx = cx0 + c.w / 2 + c.dx, ny = yb - ATY_ROW / 2 + c.dy;
        if (nx > xs + 4 && nx < x1 - 4 && ny > yt + 3) a += nucleusE(nx, ny, Math.min(c.rx, c.w / 2 - 1.5), Math.min(c.ry, (yb - ny) - 1, ny - yt - 0.5), c.dark, c.rot);
      }
    }
    out += `<g data-part="atypical">${a}</g>`;
  }
  return out;
}
// A single layer of tall columnar cells, nuclei at the base; goblet(i) marks mucus-filled goblet cells.
function columnar(xs, w, base, { h = 66, cw = 18, gi0 = 0, goblet = () => false, atypia = 0, part = 'columnar' } = {}) {
  let out = '';
  const n = Math.round(w / cw);
  for (let j = 0; j < n; j++) {
    const x = xs + j * cw, gi = gi0 + j, gob = goblet(gi);
    out += `<rect x="${f(x + 0.8)}" y="${f(base - h)}" width="${f(cw - 1.6)}" height="${f(h)}" rx="3" fill="${CYTO}" stroke="${CYTO_LINE}" stroke-width="1.1"/>`;
    if (gob) out += `<ellipse cx="${f(x + cw / 2)}" cy="${f(base - h + h * 0.3)}" rx="${f(cw * 0.36)}" ry="${f(h * 0.22)}" fill="${P.mucus.base}" stroke="${P.mucus.line}" stroke-width="1.1"/>`;
    const lift = atypia * h * 0.3, rx = cw * 0.26 * (1 + 0.5 * atypia), ry = Math.min(h * 0.12 * (1 + 0.6 * atypia), cw);
    out += nucleusE(x + cw / 2, base - h * (gob ? 0.16 : 0.24) - lift, rx, ry, atypia);
  }
  return part ? `<g data-part="${part}">${out}</g>` : out;
}
const connective = (x, y, w, h) => `<g data-part="beneath"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${P.dermis.base}" stroke="${P.dermis.line}" stroke-width="1.25"/><path class="ax-d2" d="${Array.from({ length: Math.floor((w - 20) / 40) }, (_, i) => `M${f(x + 10 + i * 40)} ${f(y + h * 0.35)} q10 -5 20 0 t20 0`).join(' ')}" fill="none" stroke="${P.dermis.lo}" stroke-width=".9"/></g>`;
const basement = (x, y, w) => `<g data-part="basement"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="3.4" fill="${P.valve.base}" stroke="${P.valve.line}" stroke-width="1"/></g>`;

/* ---------- Glyphs ---------- */
const HPLUS = `<circle r="6.5" fill="${P.h.base}" stroke="${P.h.line}" stroke-width="1.1"/><path d="M-3.2 0 H3.2 M0 -3.2 V3.2" stroke="${P.ui.white}" stroke-width="1.8"/>`;
const VIRUS = `<path d="M7 0 L3.5 6.1 L-3.5 6.1 L-7 0 L-3.5 -6.1 L3.5 -6.1 Z" fill="${P.ui.redWash}" stroke="${P.ui.red}" stroke-width="1.6"/><circle r="2.2" fill="${P.ui.red}"/>`;
const TSH = `<circle cx="-4" cy="2" r="4" fill="${P.tsh.base}" stroke="${P.tsh.line}" stroke-width="1"/><circle cx="4" cy="2" r="4" fill="${P.tsh.base}" stroke="${P.tsh.line}" stroke-width="1"/><circle cx="0" cy="-4.5" r="4" fill="${P.tsh.base}" stroke="${P.tsh.line}" stroke-width="1"/>`;
const BEAD = `<circle r="4.5" fill="${P.protein.base}" stroke="${P.protein.line}" stroke-width="1.1"/>`;

/* ================= Build the idea ================= */

// Step 1: one cell. (No transform around this picture's labels: lab-walk's control clones the first label.)
function cellPicture() {
  const c = cellBody({ shape: 'round', w: 210, h: 180, x: 148, y: 190, membrane: 'band', parts: { cell: 'cytoplasm' } });
  let b = '';
  b += text(300, 104, 'cell membrane', 'sm b', 'start') + text(300, 124, 'a thin, oily skin', 'xs muted', 'start');
  b += c.svg;
  const nuc = c.at.nucleus;
  b += leader([294, 110], [148 + 105 * 0.97 * Math.cos(-0.55), 190 + 90 * 0.97 * Math.sin(-0.55)]);
  b += text(300, 196, 'nucleus', 'sm b', 'start') + text(300, 216, 'holds most DNA', 'xs muted', 'start');
  b += leader([294, 191], [nuc[0] + 20, nuc[1] - 4]);
  b += text(300, 288, 'cytoplasm', 'sm b', 'start') + text(300, 308, 'where proteins work', 'xs muted', 'start');
  b += leader([294, 283], [222, 244]);
  return b;
}

// Step 2: an organ and its tissue, through a lens.
function tissuePicture() {
  const hc = [104, 176], src = { x: 136, y: 196, r: 11 }, lens = { x: 338, y: 182, r: 104 };
  let b = heartIcon({ x: hc[0], y: hc[1], s: 2.4, parts: { heart: 'organ' } }).svg;
  const dx = lens.x - src.x, dy = lens.y - src.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), bb = Math.acos((lens.r - src.r) / d);
  const tan = k => { const t = a + k * bb; return `M${f(src.x - src.r * Math.cos(t))} ${f(src.y - src.r * Math.sin(t))} L${f(lens.x - lens.r * Math.cos(t))} ${f(lens.y - lens.r * Math.sin(t))}`; };
  b += `<path d="${tan(1)} ${tan(-1)}" fill="none" stroke="${P.space.lensRim}" stroke-width="1.25"/><circle cx="${src.x}" cy="${src.y}" r="${src.r}" fill="none" stroke="${P.space.lensRim}" stroke-width="1.5"/>`;
  const id = uid('lens');
  let cells = '';
  for (let row = 0, y = lens.y - lens.r - 4; y < lens.y + lens.r + 20; row++, y += 26) {
    for (let x = lens.x - lens.r - 40 + (row % 2) * 36; x < lens.x + lens.r + 40; x += 72) cells += fibre(x + 34, y + 12, 68, 22, { mat: 'myo', central: true, bands: 2 });
  }
  b += `<circle cx="${lens.x}" cy="${lens.y}" r="${lens.r}" fill="${P.space.paper}"/><clipPath id="${id}"><circle cx="${lens.x}" cy="${lens.y}" r="${lens.r}"/></clipPath><g data-part="tissue" clip-path="url(#${id})">${cells}</g><circle cx="${lens.x}" cy="${lens.y}" r="${lens.r}" fill="none" stroke="${P.space.lensRim}" stroke-width="1.5"/>`;
  b += text(hc[0], 290, 'an organ:', 'sm b') + text(hc[0], 312, 'the heart', 'xs b');
  b += text(lens.x, 318, 'a tissue:', 'sm b') + text(lens.x, 340, 'heart muscle cells', 'xs b');
  return b;
}

// Step 3: demand swings up and down; one muscle cell follows it.
function demandPicture(t) {
  const D = 0.8 * Math.sin(2 * Math.PI * t), m = solve({ tissue: 'muscle', demand: D });
  let g = `<path d="M60 78 H420" stroke="${P.ui.rule}" stroke-width="8" stroke-linecap="round"/><path d="M240 68 V88" stroke="${INK}" stroke-width="1.5"/>`;
  const px = 240 + 180 * D;
  g += `<path d="M${f(px)} 74 l-9 -15 h18 Z" fill="${BLUE}"/>`;
  g += text(60, 110, 'less', 'xs b') + text(240, 110, 'normal', 'xs b') + text(420, 110, 'more', 'xs b');
  let b = text(240, 40, 'demand on the tissue', 'sm b') + `<g data-part="demand">${g}</g>`;
  const T = 50 * m.size;
  b += fibre(240, 210, 320, T, { mat: 'skeletal', bands: 3, part: 'cell' });
  b += artGhost(rrect(80, 185, 320, 50, 12));
  const words = D > 0.12 ? ['more demand: the cell builds up', 'sm b blue'] : D < -0.12 ? ['less demand: the cell scales down', 'sm b blue'] : ['normal demand: the cell holds steady', 'sm b'];
  b += text(240, 296, words[0], words[1]);
  b += text(240, 322, 'one muscle cell, over its normal outline', 'xs muted');
  return b;
}

// Step 4: structural proteins are built and broken down; equal rates keep the cell's size.
function proteinsPicture(t) {
  const x = 40, y = 140, L = 400, T = 110, r = 14;
  let fib = `<path d="${rrect(x, y, L, T, r)}" fill="${fill('skeletal')}" stroke="${P.skeletal.line}" stroke-width="1.75"/>`;
  let my = '';
  for (let i = 0; i < 5; i++) {
    const yy = y + 10 + i * 19.5;
    my += `<rect x="${x + 14}" y="${f(yy)}" width="${L - 28}" height="15" rx="6" fill="${P.skeletal.hi}" fill-opacity=".55" stroke="${P.skeletal.line}" stroke-opacity=".6" stroke-width="1.1"/>`;
    let z = '';
    for (let xx = x + 22; xx < x + L - 20; xx += 14) z += `M${f(xx)} ${f(yy + 2)} V${f(yy + 13)} `;
    my += `<path d="${z}" stroke="${P.skeletal.lo}" stroke-width="2.4" stroke-opacity=".7"/>`;
  }
  let b = `<g data-part="fibre">${fib}</g><g data-part="myofibril">${my}</g>`;
  b += `<g data-part="nucleus">${nucleusE(120, y + 5, 16, 4)}${nucleusE(330, y + 5, 16, 4)}</g>`;
  // beads in along the blue arrow, out along the ink one
  const k = t % 1;
  b += arrowB([110, 60], [110, 128], 3) + text(124, 82, 'built', 'sm b blue', 'start');
  b += arrowK([370, 262], [370, 326]) + text(356, 322, 'broken down', 'sm b', 'end');
  for (let j = 0; j < 2; j++) {
    const p = (k + j * 0.5) % 1;
    b += at(BEAD, 96, lerp(62, 124, p), ` ${fade(Math.sin(Math.PI * p) * 1.4)}`);
    b += at(BEAD, 384, lerp(264, 322, p), ` ${fade(Math.sin(Math.PI * p) * 1.4)}`);
  }
  b += text(464, 104, 'nucleus', 'sm b', 'end') + leader([458, 110], [338, y + 5]);
  b += text(40, 290, 'myofibril', 'sm b', 'start') + text(40, 310, 'protein filaments', 'xs muted', 'start');
  b += leader([82, 274], [82, y + 98]);
  b += text(40, 360, 'built as fast as broken down: the size holds', 'xs b', 'start');
  return b;
}

// Step 5: a gland cell splits in two; a heart muscle cell does not.
function dividePicture(t) {
  const e = ease.inOut(span(t, 0.15, 0.85)), sep = 96 * e, R = 46, cx = 124, cy = 200;
  const c1 = cx - sep / 2, c2 = cx + sep / 2;
  let cell = `<circle cx="${f(c1)}" cy="${cy}" r="${R}" fill="none" stroke="${CYTO_LINE}" stroke-width="3.5"/><circle cx="${f(c2)}" cy="${cy}" r="${R}" fill="none" stroke="${CYTO_LINE}" stroke-width="3.5"/>`;
  cell += `<circle cx="${f(c1)}" cy="${cy}" r="${R}" fill="${CYTO}"/><circle cx="${f(c2)}" cy="${cy}" r="${R}" fill="${CYTO}"/>`;
  if (sep < 24) cell += nucleusE(cx, cy, 14 + sep / 2, 13);
  else cell += nucleusE(c1, cy, 14, 13) + nucleusE(c2, cy, 14, 13);
  let b = `<g data-part="divide">${cell}</g>`;
  b += `<path d="M240 70 V320" stroke="${P.ui.rule}" stroke-width="1.5"/>`;
  b += text(124, 100, 'gland cell', 'sm b') + text(356, 100, 'heart muscle cell', 'sm b');
  b += fibre(356, 200, 190, 40, { mat: 'myo', central: true, bands: 2, part: 'nodivide' });
  b += `<g ${fade(span(t, 0.6, 0.9))}>${text(124, 290, 'divides into two', 'sm b blue')}</g>`;
  b += text(356, 290, 'stays one cell', 'sm b');
  b += text(124, 314, 'a copy of itself', 'xs muted') + text(356, 314, 'grows larger instead', 'xs muted');
  return b;
}

// Step 6: mass = cell size x cell number.
function massPicture() {
  const sq = (x, y, s) => `<rect x="${f(x)}" y="${f(y)}" width="${f(s)}" height="${f(s)}" rx="5" fill="${CYTO}" stroke="${CYTO_LINE}" stroke-width="1.4"/>` + nucleusE(x + s / 2, y + s / 2, s * 0.2, s * 0.2);
  const grid = (cx, cols, rows, s) => { let g = ''; const W = cols * (s + 3) - 3, H = rows * (s + 3) - 3; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) g += sq(cx - W / 2 + i * (s + 3), 170 - H / 2 + j * (s + 3), s); return g; };
  const big = 34 * Math.sqrt(1.5);
  let b = text(88, 50, 'normal', 'sm b') + text(240, 50, 'bigger cells', 'sm b') + text(392, 50, 'more cells', 'sm b');
  b += grid(88, 2, 2, 34) + `<g data-part="bigger">${grid(240, 2, 2, big)}</g><g data-part="more">${grid(392, 3, 2, 34)}</g>`;
  b += text(88, 244, '4 cells', 'xs muted') + text(240, 244, '4 bigger cells', 'xs muted') + text(392, 244, '6 cells', 'xs muted');
  const bar = (cx, m, col) => `<rect x="${f(cx - 18)}" y="${f(320 - 44 * m)}" width="36" height="${f(44 * m)}" fill="${col}" stroke="${INK}" stroke-width="1.25"/>`;
  b += `<g data-part="mass">${bar(88, 1, P.ui.rule)}${bar(240, 1.5, P.ui.blueWash)}${bar(392, 1.5, P.ui.blueWash)}</g>`;
  b += `<path d="M16 320.5 H464" stroke="${INK}" stroke-width="1.25"/>`;
  b += text(88, 346, 'mass 1', 'xs b') + text(240, 346, 'mass 1.5', 'xs b blue') + text(392, 346, 'mass 1.5', 'xs b blue');
  return b;
}

// Step 7: two linings, two cell types.
function typePicture() {
  let b = text(124, 70, 'stratified squamous', 'sm b') + text(124, 92, 'many layers, flat on top', 'xs muted');
  b += text(356, 70, 'columnar', 'sm b') + text(356, 92, 'one layer of tall cells', 'xs muted');
  b += connective(24, 253.4, 200, 30) + connective(256, 253.4, 200, 30);
  b += squamous(24, 200, 250, { part: 'squamous' }) + basement(24, 250, 200);
  b += columnar(256, 200, 250, { h: 80, cw: 25, part: 'columnar' }) + basement(256, 250, 200);
  b += text(124, 314, 'esophagus, cervix', 'xs b') + text(356, 314, 'stomach, intestine', 'xs b');
  return b;
}

// Step 8: stem cells at the base divide; a daughter rises, flattens and is shed.
function stemPicture(t) {
  const x0 = 40, w = 400, base = 280;
  let b = connective(x0, base + 3.4, w, 30) + squamous(x0, w, base, { part: '', basalPart: 'stem' }) + basement(x0, base, w);
  const p = t % 1, rowsY = []; let below = 0;
  for (const r of SQ) { rowsY.push(base - below - r.h / 2); below += r.h; }
  let y, cw, ch, op = 1;
  if (p < 0.2) { const q = ease.inOut(p / 0.2); y = lerp(rowsY[0], rowsY[1], q); cw = 24; ch = lerp(22, 20, q); }
  else if (p < 0.85) { const q = (p - 0.2) / 0.65, fi = q * 3, i = Math.min(2, Math.floor(fi)), u = ease.inOut(fi - i); y = lerp(rowsY[i + 1], rowsY[i + 2], u); cw = lerp(SQ[i + 1].w, SQ[i + 2].w, u); ch = lerp(SQ[i + 1].h, SQ[i + 2].h, u); }
  else { const q = (p - 0.85) / 0.15; y = rowsY[4] - 22 * q; cw = 60; ch = 10; op = 1 - q; }
  const cx = 234;
  b += `<g ${fade(op)}><rect x="${f(cx - cw / 2)}" y="${f(y - ch / 2)}" width="${f(cw)}" height="${f(ch)}" rx="3" fill="${CYTO}" stroke="${BLUE}" stroke-width="2.2"/>${nucleusE(cx, y, Math.min(6, cw / 4), Math.min(5.5, ch / 2 - 1.5))}</g>`;
  b += arrowK([300, 262], [300, 204], 2.5);
  b += text(456, 104, 'daughters rise,', 'xs b', 'end') + text(456, 124, 'mature and flatten', 'xs b', 'end');
  b += text(234, 160, 'old cells are shed', 'xs muted');
  b += text(40, 340, 'stem cells divide here', 'sm b', 'start') + leader([110, 324], [110, base - 11]);
  return b;
}

// Step 9: a healthy lining, in order.
function orderPicture() {
  const x0 = 24, w = 432, base = 250;
  let b = text(456, 104, 'surface: flat, mature cells', 'xs b', 'end') + leader([380, 110], [380, base - SQ_H + 5]);
  b += connective(x0, base + 3.4, w, 34) + squamous(x0, w, base, { part: 'layers' }) + basement(x0, base, w);
  b += text(24, 322, 'base: small, even nuclei', 'xs b', 'start') + leader([100, 306], [96, base - 11]);
  b += text(456, 322, 'basement membrane', 'sm b', 'end') + leader([380, 304], [380, base + 1.7]);
  return b;
}

/* ================= The model's pictures (What changes it, Explore, Clinical values) ================= */

// Heart: the left ventricle cut across, and four of its muscle cells magnified.
const HP = { cx: 122, cy: 176, ro0: 66, ri0: 44, sx: 357, sL: 190, T0: 20 };
function ringRadii(mass) {
  const A = mass * (HP.ro0 ** 2 - HP.ri0 ** 2), ro = HP.ro0 + 10 * (mass - 1);
  return { ro, ri: Math.sqrt(Math.max(ro * ro - A, 100)) };
}
// Only the lesson's hypertrophy step (pressure overload) names the cavity; Explore and Clinical values,
// which also show the athlete's heart, say only that the muscle grows.
function heartPicture(m, { ghost = true, wordsOp = 1, mode = 'explore' } = {}) {
  const { cx, cy } = HP, { ro, ri } = ringRadii(m.mass);
  let b = text(cx, 64, 'left ventricle, cut across', 'xs b') + text(HP.sx, 64, '4 heart muscle cells', 'xs b');
  b += `<g data-part="wall"><path d="${circleD(cx, cy, ro)} ${circleD(cx, cy, ri)}" fill-rule="evenodd" fill="${P.myo.base}" stroke="${P.myo.line}" stroke-width="1.75"/></g>`;
  b += `<circle cx="${cx}" cy="${cy}" r="${f(ri)}" fill="${P.oxy.base}" stroke="${P.myo.line}" stroke-width="1.25"/>`;
  const T = HP.T0 * m.size, total = 4 * T + 15, top = cy - total / 2, sx0 = HP.sx - HP.sL / 2;
  const lx = cx + (ro + ri) / 2;
  b += `<path d="M${f(lx + 7)} ${f(cy - 3)} L${f(sx0 - 4)} ${f(top)} M${f(lx + 7)} ${f(cy + 3)} L${f(sx0 - 4)} ${f(top + total)}" stroke="${P.space.lensRim}" stroke-width="1.25"/><circle cx="${f(lx)}" cy="${cy}" r="7" fill="none" stroke="${P.space.lensRim}" stroke-width="1.5"/>`;
  let cells = '';
  for (let i = 0; i < 4; i++) cells += fibre(HP.sx, top + T / 2 + i * (T + 5), HP.sL, T, { mat: 'myo', central: true, bands: Math.max(2, Math.round(3 * m.size)) });
  b += `<g data-part="cells">${cells}</g>`;
  if (ghost) {
    const t0 = 4 * HP.T0 + 15;
    b += `<g data-ghost="normal">${artGhost(circleD(cx, cy, HP.ro0))}${artGhost(circleD(cx, cy, HP.ri0))}${artGhost(rrect(sx0 - 2, cy - t0 / 2 - 2, HP.sL + 4, t0 + 4, 10))}</g>`;
  }
  if (Math.abs(m.size - 1) > 0.02) {
    const up = m.size > 1;
    b += `<g ${fade(wordsOp)}>${arrowB([cx, 286], [cx, cy + ro + 4])}${arrowB([HP.sx, 286], [HP.sx, top + total + 4])}`
      + text(cx, 310, up ? 'wall thickens' : 'wall thins', 'sm b blue') + text(cx, 332, mode === 'hypertrophy' ? 'pressure overload pattern' : up ? 'more muscle, same cells' : 'less muscle, same cells', 'xs b')
      + text(HP.sx, 310, up ? 'each cell thicker' : 'each cell thinner', 'sm b blue') + text(HP.sx, 332, `${pct(m.size - 1)} ${up ? 'bigger' : 'smaller'}; still 4`, 'xs b') + '</g>';
  }
  return b;
}

// Skeletal muscle: a bundle of seven fibres, cut across.
const FAS = { cx: 140, cy: 196, d: 70, r0: 31 };
function fasciclePicture(m, { ghost = true, wordsOp = 1 } = {}) {
  const r = FAS.r0 * Math.sqrt(m.size), d = Math.max(FAS.d, 2 * r + 8), outer = d + Math.max(r, FAS.r0) + 12, g = Math.min(1, (FAS.d + FAS.r0 + 12) / outer);
  const centres = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [d * Math.cos(i * Math.PI / 3 - Math.PI / 3), d * Math.sin(i * Math.PI / 3 - Math.PI / 3)])];
  let inner = `<g data-part="connective"><circle cx="0" cy="0" r="${f(outer)}" fill="${P.dermis.base}" stroke="${P.dermis.line}" stroke-width="${f(1.75 / g)}"/></g>`;
  let fib = '';
  const n = Math.round(13 * m.size);
  for (const [x, y] of centres) {
    fib += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill('skeletal')}" stroke="${P.skeletal.line}" stroke-width="${f(1.75 / g)}"/>`;
    let dots = '';
    for (let i = 0; i < n; i++) { const rr = (r - 8) * Math.sqrt((i + 0.5) / n), a = i * 2.39996; dots += `<circle cx="${f(x + rr * Math.cos(a))}" cy="${f(y + rr * Math.sin(a))}" r="2.6" fill="${P.skeletal.lo}" fill-opacity=".6"/>`; }
    fib += dots;
    for (const a of [0.7, 3.8]) fib += nucleusE(x + (r - 4) * Math.cos(a), y + (r - 4) * Math.sin(a), 5.5, 2.6, 0, a * 180 / Math.PI + 90);
  }
  inner += `<g data-part="fibres">${fib}</g>`;
  if (ghost) inner += `<g data-ghost="normal">${centres.map(([x, y]) => artGhost(circleD(x * FAS.d / d, y * FAS.d / d, FAS.r0), { s: g })).join('')}</g>`;
  let b = `<g transform="translate(${FAS.cx} ${FAS.cy})${g < 1 ? ` scale(${f(g)})` : ''}">${inner}</g>`;
  b += text(280, 92, 'muscle fibres', 'sm b', 'start') + text(280, 112, 'each fibre is one cell', 'xs muted', 'start');
  const tf = ([x, y]) => [FAS.cx + x * g, FAS.cy + y * g];
  b += leader([274, 98], tf([centres[1][0] + 6, centres[1][1] - 6]));
  b += text(280, 176, 'connective tissue', 'xs b', 'start') + leader([274, 171], tf([d + r + (outer - d - r) / 2, 0]).map((v, i) => i ? v - 14 : v));
  if (Math.abs(m.size - 1) > 0.02) {
    const up = m.size > 1, end = tf([centres[2][0] + r * 0.8, centres[2][1] + r * 0.4]);
    b += `<g ${fade(wordsOp)}>${text(280, 248, up ? 'each fibre grows' : 'each fibre shrinks', 'sm b blue', 'start')}${text(280, 270, `${pct(m.size - 1)} ${up ? 'bigger' : 'smaller'}`, 'xs b', 'start')}${text(280, 292, 'still 7 fibres', 'xs b', 'start')}${arrowB([274, 248], end)}</g>`;
  }
  return b;
}

// Thyroid follicle: a ring of cells around colloid. New cells are slipped in one by one.
const FOL = { cx: 150, cy: 196, w: 30, th: 26 };
const NEW_AT = [1, 5, 3, 7, 0, 4, 2, 6];
const FOL_CELL = mix(P.thyroid.hi, P.ui.white, 0.55);
function follicleGeom(count, size) {
  const k = Math.sqrt(size), w = FOL.w * k, th = FOL.th * k, extra = (count - 1) * 8, list = [];
  for (let i = 0; i < 8; i++) { list.push(1); const j = NEW_AT.indexOf(i); const q = clamp(extra - j, 0, 1); if (q > 0) list.push(q); }
  const total = list.reduce((a, q) => a + q * w, 0), rMid = total / (2 * Math.PI);
  return { k, w, th, list, rMid, rIn: rMid - th / 2, rOut: rMid + th / 2 };
}
function folliclePicture(m, { ghost = true, wordsOp = 1, tsh = 0 } = {}) {
  const { cx, cy } = FOL, G = follicleGeom(m.count, m.size), g0 = follicleGeom(1, 1);
  let b = `<g data-part="colloid"><circle cx="${cx}" cy="${cy}" r="${f(G.rIn - 0.5)}" fill="${P.colloid.base}" stroke="${P.colloid.line}" stroke-width="1.25"/></g>`;
  let cells = '', ang = -Math.PI / 2;
  const pt2 = (r, a) => `${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`;
  for (const q of G.list) {
    const da = q * G.w / G.rMid, gap = Math.min(1.6 / G.rMid, da / 3), a0 = ang + gap / 2, a1 = ang + da - gap / 2;
    if (q > 0.12) {
      cells += `<path d="M${pt2(G.rOut, a0)} A${f(G.rOut)} ${f(G.rOut)} 0 0 1 ${pt2(G.rOut, a1)} L${pt2(G.rIn, a1)} A${f(G.rIn)} ${f(G.rIn)} 0 0 0 ${pt2(G.rIn, a0)} Z" fill="${FOL_CELL}" stroke="${P.thyroid.line}" stroke-width="1.3"/>`;
      const am = (a0 + a1) / 2, nr = 5.5 * G.k * Math.min(1, q * 1.4);
      cells += `<circle cx="${f(cx + G.rMid * Math.cos(am))}" cy="${f(cy + G.rMid * Math.sin(am))}" r="${f(nr)}" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1.1"/>`;
    }
    ang += da;
  }
  b += `<g data-part="follicle">${cells}</g>`;
  if (ghost) b += `<g data-ghost="normal">${artGhost(circleD(cx, cy, g0.rOut))}</g>`;
  if (tsh > 0) {
    let s = '';
    for (let i = 0; i < 4; i++) { const p = (tsh + i * 0.25) % 1, x = lerp(30, cx - G.rOut * 0.7, p), y = lerp(70 + i * 8, cy - G.rOut * 0.7, p); s += at(TSH, x, y, ` ${fade(Math.sin(Math.PI * p) * 1.5)}`); }
    b += s + text(16, 40, 'TSH: keep growing', 'xs b', 'start');
  }
  const cellAt = -Math.PI / 6;
  b += text(270, 92, 'follicle cells', 'sm b', 'start') + leader([264, 98], [cx + G.rMid * Math.cos(cellAt), cy + G.rMid * Math.sin(cellAt)]);
  b += text(270, 236, 'colloid', 'sm b', 'start') + leader([264, 230], [cx + 8, cy + 6]);
  const n = Math.round(8 * m.count);
  if (m.count > 1.01 || Math.abs(m.size - 1) > 0.02) {
    const aA = Math.PI * 0.75, grew = G.rOut > g0.rOut;
    b += `<g ${fade(wordsOp)}>`;
    if (G.rOut - g0.rOut > 12) b += arrowB([cx + g0.rOut * Math.cos(aA), cy + g0.rOut * Math.sin(aA)], [cx + (G.rOut + 18) * Math.cos(aA), cy + (G.rOut + 18) * Math.sin(aA)], 3);
    b += text(270, 282, m.count > 1.01 ? `8 cells to ${n} cells` : 'still 8 cells', 'sm b blue', 'start');
    b += text(270, 304, m.size < 0.99 ? `each ${pct(m.size - 1)} smaller` : 'each the same size', 'xs b', 'start');
    if (grew) b += text(270, 326, 'the follicle widens', 'xs b', 'start');
    b += '</g>';
  }
  return b;
}

// A lining patch: eight stretches, each 54 wide. Chronic irritation swaps stretches for columnar cells with
// goblet cells, starting at the stomach end (right); persistent damage fills the thickness with
// disordered cells from the base up.
const LIN = { x0: 24, seg: 54, n: 8, base: 296 };
const H_PLUS_AT = [[150, 168], [206, 150], [262, 178], [318, 156], [178, 196], [290, 200], [236, 128], [345, 190]];
function liningPicture(m, { ghost = true, wordsOp = 1, mode = 'explore', t = 1 } = {}) {
  const { x0, seg, n, base } = LIN, W = seg * n, k = m.count * m.size, Hc = 66 * k, Hs = SQ_H * k;
  let b = connective(x0, base + 3.4, W, 34);
  const rc = m.replaced * n;
  for (let i = 0; i < n; i++) {
    const q = clamp(rc - (n - 1 - i), 0, 1), xs = x0 + i * seg;
    if (q < 1) b += `<g${q > 0 ? ` ${fade(1 - q)}` : ''}>${squamous(xs, seg, base, { k, atypia: m.atypia, ox: x0 })}</g>`;
    if (q > 0) b += `<g${q < 1 ? ` ${fade(q)}` : ''}>${columnar(xs, seg, base, { h: Hc, gi0: i * 3, goblet: gi => gi % 3 === 1, atypia: m.atypia })}</g>`;
  }
  b += basement(x0, base, W);
  const surf0 = base - SQ_H;
  if (ghost) {
    let gh = '';
    if (Math.abs(k - 1) > 0.02) gh += artGhost(`M${x0} ${surf0} H${x0 + W}`);
    else if (rc > 0.05) gh += artGhost(`M${f(x0 + W - Math.min(rc, n) * seg)} ${surf0} H${x0 + W}`);
    if (m.atypia > 0.02) gh += artGhost(`M${x0} ${base - SQ[0].h * k} H${x0 + W}`);
    if (gh) b += `<g data-ghost="normal">${gh}</g>`;
  }
  if (mode === 'metaplasia') {
    b += text(240, 44, 'acid washes up from the stomach', 'xs b red');
    b += H_PLUS_AT.map(([x, y], i) => at(HPLUS, x, y + 8 * Math.sin(2 * Math.PI * (t + i * 0.13)))).join('');
    b += text(24, 90, 'squamous lining', 'sm b', 'start') + text(24, 110, 'the normal type here', 'xs muted', 'start') + leader([70, 116], [64, base - 30]);
    b += `<g ${fade(wordsOp)}>${text(456, 90, 'columnar + goblet cells', 'sm b blue', 'end')}${text(456, 110, 'a gut cell type', 'xs b', 'end')}${leader([420, 116], [420, base - 30])}${arrowB([375, surf0 - 22], [375, base - Hc - 2], 3)}</g>`;
    b += text(24, 362, 'toward the mouth', 'xs muted', 'start') + text(456, 362, 'toward the stomach', 'xs muted', 'end');
  } else if (mode === 'dysplasia') {
    b += text(240, 44, 'persistent high-risk HPV', 'xs b red');
    b += [[120, 70], [360, 70], [402, 84], [78, 84]].map(([x, y]) => at(VIRUS, x, y)).join('');
    const front = base - m.atypia * Hs;
    b += `<g ${fade(wordsOp)}>${text(24, 128, 'atypical cells', 'sm b blue', 'start')}${text(24, 148, 'cell and nucleus sizes change', 'xs b', 'start')}${leader([96, 154], [92, base - 10])}`
      + `${text(456, 128, 'orderly layers lost', 'sm b blue', 'end')}`
      + `${base - SQ[0].h - front > 12 ? arrowB([440, base - SQ[0].h], [440, front + 2], 3) : ''}</g>`;
    b += text(24, 366, 'a precursor lesion: it can come before cancer', 'xs b', 'start');
  } else {
    const words = [];
    if (m.replaced > 0.005) words.push(`${pct(m.replaced)} of the patch now columnar`);
    if (m.atypia > 0.005) words.push(`atypical cells fill ${pct(m.atypia)} of the thickness`);
    if (Math.abs(k - 1) > 0.02) words.push(k > 1 ? 'more cells: the lining thickens' : 'smaller cells: the lining thins');
    if (!words.length) words.push('a normal squamous lining');
    words.slice(0, 3).forEach((w, i) => { b += text(24, 30 + i * 22, w, i === 0 && words[0] !== 'a normal squamous lining' ? 'xs b blue' : 'xs b', 'start'); });
    if (m.replaced > 0.005) b += text(24, 362, 'esophagus: toward the mouth', 'xs muted', 'start') + text(456, 362, 'toward the stomach', 'xs muted', 'end');
  }
  return b;
}

const PIC = {
  heart: { draw: heartPicture, h: 344, name: 'The left ventricle cut across and four of its muscle cells magnified' },
  muscle: { draw: fasciclePicture, h: 320, name: 'A bundle of seven skeletal muscle fibres cut across, in connective tissue' },
  gland: { draw: folliclePicture, h: 336, name: 'A thyroid follicle: a ring of follicle cells around colloid' },
  lining: { draw: liningPicture, h: 380, name: 'A patch of esophagus lining on its basement membrane' },
};
const dirOf = (v, tol = 0.004) => v > 1 + tol ? 'up' : v < 1 - tol ? 'down' : 'same';
function compareRows(m) {
  const row = (k, v, up, down) => { const d = dirOf(v); return [k, d, d === 'same' ? 'no change' : `${pct(v - 1)} ${d === 'up' ? up : down}`]; };
  const rows = [row('Cell size', m.size, 'bigger', 'smaller'), row('Cell number', m.count, 'more', 'fewer'), row('Tissue mass', m.mass, 'more', 'less')];
  if (TISSUES[m.tissue].lining) {
    rows.push(['Another cell type', m.replaced > 0.005 ? 'up' : 'same', m.replaced > 0.005 ? `${pct(m.replaced)} of the patch` : 'none']);
    rows.push(['Atypical cells', m.atypia > 0.005 ? 'up' : 'same', m.atypia > 0.005 ? `${pct(m.atypia)} of the thickness` : 'none']);
  }
  return rows;
}
const describe = m => compareRows(m).map(([k, , w]) => `${k.toLowerCase()}: ${w}`).join('; ');

/* ---------- What changes it ---------- */
const CHANGE = {
  hypertrophy: { stages: [[0, 'more work'], [0.15, 'cells add protein'], [0.7, 'the wall is thicker']], label: 'The wall of the left ventricle thickens over a dashed outline of normal, and four magnified heart muscle cells each grow thicker, with the same four cells.' },
  hyperplasia: { stages: [[0, 'TSH stays high'], [0.15, 'cells divide'], [0.7, 'the follicle is wider']], label: 'A thyroid follicle, a ring of cells around colloid, gains cells of the same size one by one as TSH arrives, so the ring widens past its dashed normal outline.' },
  atrophy: { stages: [[0, 'less use'], [0.15, 'protein is lost'], [0.7, 'each fibre is smaller']], label: 'Seven skeletal muscle fibres, cut across, each shrink inside their dashed normal outlines; the number of fibres stays seven and the connective tissue between them shows more.' },
  metaplasia: { stages: [[0, 'acid reflux'], [0.15, 'the lining is replaced'], [0.75, 'a new cell type']], label: 'Acid washes onto the esophagus lining. From the stomach end, stretch by stretch, the flat layered squamous lining is replaced by one layer of tall columnar cells with goblet cells, below the dashed line of the old surface.' },
  dysplasia: { stages: [[0, 'persistent HPV'], [0.15, 'atypical cells climb'], [0.75, 'order is lost']], label: 'A layered squamous lining. Atypical cells with changed cell and nucleus sizes fill the lining, drawn from the base up past the dashed top of the normal basal layer, until they fill 60% of its thickness and the orderly layers are lost.' },
};
function settingsAt(kind, e) {
  const s = LESSON[kind];
  return { tissue: s.tissue, demand: (s.demand || 0) * e, irritation: (s.irritation || 0) * e, damage: (s.damage || 0) * e };
}
function changeScene(kind) {
  const c = CHANGE[kind], pic = PIC[LESSON[kind].tissue];
  return {
    duration: 4200,
    stages: c.stages,
    render(t) {
      const e = ease.inOut(span(t, 0.12, 0.85)), m = solve(settingsAt(kind, e)), wordsOp = span(t, 0.55, 0.85);
      const body = pic.draw(m, { ghost: true, wordsOp, mode: kind, tsh: kind === 'hyperplasia' ? t : 0, t });
      return { svg: svg(c.label, body, { h: pic.h }), readout: readout(compareRows(m)) };
    },
  };
}

/* ---------- Scenes, one per step kind ---------- */
const still = (label, draw, h) => () => svg(label, draw(), { h });
const scenes = {
  cell: still('One round cell cut open: a dark nucleus in the middle, cytoplasm with small organelles around it, and a thin golden cell membrane at its edge, each labelled.', cellPicture, 336),
  tissue: still('A small heart, the organ, with a lens that magnifies a patch of its wall: rows of heart muscle cells, the tissue, laid side by side.', tissuePicture, 352),
  demand: { duration: 6000, loop: true, rest: 0.25, render: t => svg('A demand gauge runs from less to normal to more. As its pointer swings toward more, a muscle cell below grows thicker than its dashed normal outline; toward less, it grows thinner.', demandPicture(t), { h: 336 }) },
  proteins: { duration: 3200, loop: true, rest: 0.4, render: t => svg('A long muscle cell with its nuclei at the edge, filled with five striped myofibrils. Protein beads enter along a blue arrow marked built and leave along an ink arrow marked broken down, so its size holds.', proteinsPicture(t), { h: 372 }) },
  divide: { duration: 3600, render: t => svg('Left: a round gland cell pinches in two, each with its own nucleus. Right: a long heart muscle cell stays one cell.', dividePicture(t), { h: 330 }) },
  mass: still('Three patches of cells with a mass bar under each: a normal patch of 4 cells, mass 1; 4 bigger cells, mass 1.5; and 6 normal-sized cells, mass 1.5.', massPicture, 360),
  type: still('Left: stratified squamous lining, many layers of cells that flatten toward the top. Right: columnar lining, one layer of tall cells. Both sit on a thin basement membrane over connective tissue.', typePicture, 330),
  stem: { duration: 4400, loop: true, rest: 0.5, render: t => svg('A layered squamous lining. A daughter cell, outlined in blue, leaves the stem cells of the basal row, rises through the layers flattening as it goes, and is shed at the surface.', stemPicture(t), { h: 352 }) },
  order: still('A healthy squamous lining: small, even nuclei in the basal row, cells flattening layer by layer to the surface, all on a thin basement membrane over connective tissue.', orderPicture, 336),
  hypertrophy: changeScene('hypertrophy'),
  hyperplasia: changeScene('hyperplasia'),
  atrophy: changeScene('atrophy'),
  metaplasia: changeScene('metaplasia'),
  dysplasia: changeScene('dysplasia'),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ tissue: $('#tissue'), demand: $('#demand'), irritation: $('#irritation'), damage: $('#damage') });
const settingsNow = () => { const u = ui(); return { tissue: u.tissue.value, demand: +u.demand.value / 100, irritation: +u.irritation.value / 100, damage: +u.damage.value / 100 }; };
const model = () => solve(settingsNow());
const signed = x => x === 0 ? 'normal' : `${x > 0 ? '+' : '-'}${Math.abs(x)}%`;
function picture(m) {
  const p = PIC[m.tissue];
  return svg(`${p.name}, drawn from the teaching model over a dashed outline of normal. Compared with normal: ${describe(m)}.`, p.draw(m, { ghost: true }), { h: p.h });
}
let cv = null, base = null;
function renderExplore() {
  const u = ui(), m = model(), lining = TISSUES[m.tissue].lining;
  $('#explore-visual').innerHTML = picture(m) + readout(compareRows(m));
  $('#demand-out').textContent = signed(+u.demand.value);
  u.irritation.disabled = u.damage.disabled = !lining;
  $('#irritation-out').textContent = lining ? `${u.irritation.value}%` : 'linings only';
  $('#damage-out').textContent = lining ? `${u.damage.value}%` : 'linings only';
  const x = v => `×${v.toFixed(2)}`;
  let html = `<b>${esc(TISSUES[m.tissue].label)}, demand ${esc(signed(+u.demand.value))}.</b> Cell size ${x(m.size)} · cell number ${x(m.count)} · tissue mass ${x(m.mass)}`;
  if (lining) html += ` · another cell type ${pct(m.replaced)} of the patch · atypical cells ${pct(m.atypia)} of the thickness`;
  html += `. Adaptations shown: ${m.present.length ? m.present.join(', ') : 'none'}.`;
  if (base) {
    const o = organs(m, base);
    html += ` Model organ readings: heart ${o.heartF.toFixed(0)} g (female) and ${o.heartM.toFixed(0)} g (male), thyroid ${o.thyroid.toFixed(1)} g and skeletal muscle ${o.muscleShare.toFixed(1)}% of body weight.`;
  }
  $('#model-results').innerHTML = html;
}
function wireExplore() {
  const u = ui();
  for (const el of [u.tissue, u.demand, u.irritation, u.damage]) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { selectedState = 'custom'; update(); });
  $('#reset').addEventListener('click', () => { setControls({ tissue: 'heart', demand: 0, irritation: 0, damage: 0 }); selectedState = 'baseline'; update(); });
}
function setControls(s) {
  const u = ui();
  u.tissue.value = s.tissue; u.demand.value = Math.round((s.demand || 0) * 100);
  u.irritation.value = Math.round((s.irritation || 0) * 100); u.damage.value = Math.round((s.damage || 0) * 100);
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
function scaleFor(v) {
  if (v.threshold) return [0, v.low * 3];
  if (v.low == null || v.high == null) return [v.typical * 0.4, v.typical * 2.2];
  const pad = Math.max((v.high - v.low) * 1.1, v.high * 0.3);
  let hi = v.high + pad;
  if (/percent/.test(v.unit)) hi = Math.min(100, hi);
  return [Math.max(0, v.low - pad), hi];
}
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.threshold) return (v.threshold === 'atLeast' ? shown >= v.low : shown > v.low) ? 'meets the criterion' : 'below the criterion';
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.02 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
let selectedState = 'baseline';
function applyState(id) {
  const st = cv.states.find(s => s.id === id);
  if (!st) return;
  if (st.model) setControls(st.model);
  selectedState = id;
  update();
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state'), groups = [...new Set(cv.states.map(s => s.group))];
  sel.innerHTML = groups.map(g => `<optgroup label="${esc(g)}">${cv.states.filter(s => s.group === g).map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('')}</optgroup>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); });
  $('#clinical-demand').addEventListener('input', e => { ui().demand.value = e.target.value; selectedState = 'custom'; update(); });
  $('#clinical-reset').addEventListener('click', () => applyState('baseline'));
  for (const v of cv.values) {
    const pos = posOf(v), range = v.low != null && v.high != null, modelled = !!v.modelKey;
    const row = document.createElement('div');
    row.className = 'value-row'; row.dataset.cv = v.id;
    const left = document.createElement('div');
    left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
    left.querySelector('h3').textContent = v.label;
    const right = document.createElement('div');
    const [lo, hi] = scaleFor(v);
    const band = v.threshold ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(380 - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 4 V42"/>`
      : range ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>`
      : `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
    right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}${modelled ? '<line class="marker" x1="20" x2="20" y1="4" y2="42"/>' : ''}</svg><div class="key"></div>`;
    const what = v.threshold ? `the cited criterion, ${v.display} ${v.unit}, with the side that meets it shaded` : range ? 'the cited range as a shaded band' : 'the cited typical value as a tick';
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${what}${modelled ? ', and a blue marker for the teaching model' : '; the teaching model has no marker here'}`);
    right.querySelector('.key').textContent = `${v.threshold ? `Cited criterion: ${v.display} ${v.unit} (shaded side meets it)` : range ? `Cited range ${v.display} ${v.unit} (shaded)` : `Cited typical value ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)}${modelled ? ' · blue line: model' : ''}`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `"${v.excerpt}" ${v.where} [${v.source}; file ${v.file}]${v.note ? ' · ' + v.note : ''}`;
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
  const m = model(), o = organs(m, base), u = ui();
  $('#clinical-visual').innerHTML = picture(m);
  $('#clinical-demand').value = u.demand.value;
  $('#clinical-demand-label').textContent = signed(+u.demand.value);
  const st = cv.states.find(s => s.id === selectedState);
  $('#clinical-state').value = st ? st.id : 'custom';
  $('#state-summary').textContent = st
    ? `${st.label}: ${st.summary}${st.model ? '' : ' (Described only: the teaching model cannot show this state, so it keeps its current settings.)'}`
    : `Custom settings: ${TISSUES[m.tissue].label.toLowerCase()}, demand ${signed(+u.demand.value)}. No cited state matches, so no directions are shown.`;
  $('#state-evidence').innerHTML = st ? st.evidence.map(q => `<p>"${esc(q.excerpt)}" <span>${esc(q.where)} [${esc(q.source)}; file ${esc(q.file)}]</span></p>`).join('') + (st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '') : '<p>Custom settings: no cited state matches.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    if (v.modelKey) {
      const x = o[v.modelKey];
      row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
      row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
      const mk = row.querySelector('.marker'), px = posOf(v)(x);
      mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    } else {
      row.querySelector('.reading').textContent = 'Not modelled';
      row.querySelector('.status').textContent = 'A reference figure only: the teaching model has no value for it.';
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
    for (const id of ['heartF', 'heartM', 'thyroid', 'muscleShare']) if (typeof data.modelBaseline?.[id] !== 'number') throw new Error(`no ${id}`);
    cv = data;
    base = data.modelBaseline;
    buildClinical();
  } catch (err) {
    cv = null; base = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely still run, without organ readings.`;
  }
  wireExplore();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
