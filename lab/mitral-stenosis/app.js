// Lesson 44: Mitral stenosis. The kit (/lab/kit/kit.js) runs the page; /lab/kit/valves.js holds the heart, the
// tracings and the two tabs this lesson shares with Lessons 43 and 45; this file holds the lesson's own pictures.
//
// Expected behaviour (lab-check and lab-walk are its tests; the beat's are tools/lab-leftbeat-test.mjs):
//   - Every picture is one moment, or one whole beat, of the shared left-heart model: how far the valve opens, the jet
//     through it, the pressures on each side and the rumble are all read off the same numbers.
//   - The gradient is shaded wherever blood is crossing the mitral valve: a sliver in a healthy heart, a band through
//     the whole of filling when the valve is narrow.
//   - Each change starts from the heart before it (dashed), names what moved in blue, and lists the directions below.
//   - The narrow valve's settings come from clinical-values.json. No reference value lives in this file.
//   - Fluid is drawn in the lungs only where the model's pressure has passed the cited one, and step 13's scale marks both.
import { lesson } from '/lab/kit/kit.js';
import { valveTabs, heart, closeUp, graph, sound, phaseBracket, volumes, tag, plate, blueArrow, mitralFace, still, beating, changing, scen, sweep, chain, leftBeat, cited, way, mL, fade, text, f, clamp, lerp, leader, artGhost, P } from '/lab/kit/valves.js';
import { closing } from '/lab/kit/leftbeat.js';
import { fluidAt, closed, STAGES } from './lungs.js';
import { alveolus, alveolarCapillary } from '/lab/kit/art/lung.js';
import { heartSection, sectionGeometry } from '/lab/kit/art/heart.js';
import { placer, smooth } from '/lab/kit/art/core.js';

const beatOf = x => leftBeat(scen(x));
const r0 = x => Math.round(x);
const FILLING = 0.66;                                   // the moment most pictures stop at: the middle of filling
const LOW = { max: 32, ticks: [0, 10, 20, 30], keys: ['lv', 'la'] };   // the scale the atrium's pressure needs
const rowsFor = (b, g, more = []) => [
  ['Pressure in the atrium', way(b.values.laMean, g.values.laMean), `near ${r0(b.values.laMean)} mmHg in this model`],
  ['Blood sent out each beat', way(b.values.forward, g.values.forward, 0.02), mL(b.values.forward, g.values.forward)], ...more];

/* ---------- How the ventricle fills ---------- */
function openBeat(phi, t) {
  const h = heart(leftBeat({}), 0.58, { x: 14, y: 6, s: 1.5, key: 'open', drift: t * 3, state: { inflow: 1 } }), X = 322;
  let s = h.svg + tag(['pulmonary veins,', 'from the lungs'], X, 60, h.pic([232, 90]), { part: 'veins' }) + tag('left atrium', X, 176, h.pic([176, 106]), { part: 'atrium' });
  s += tag(['mitral valve,', 'wide open'], X, 232, h.at['mitral-posterior'], { part: 'mitral' }) + tag('left ventricle', X, 316, h.blood(), { part: 'ventricle' });
  return { s: s + text(180, 384, 'diastole: the ventricle relaxed and filling', 'xs muted'), h: 396 };
}
function wavesBeat(phi) {
  const b = leftBeat({}), c = closeUp(b, phi, { h: 176, s: 2, key: 'waves', shift: [0, 10] });
  const g = graph(b, { y: 226, h: 146, max: 520, ticks: [0, 200, 400], keys: ['qm'], unit: 'mL/s', now: phi, id: 'waves' }), at = p => g.X(p * b.T);
  let s = g.svg + `<g data-part="early">${text(at(0.7), g.Y(440), 'early filling', 'sm b')}</g><g data-part="kick">${text(at(0.06), g.Y(330), 'atrial kick', 'sm b', 'start')}</g>`;
  return { s: c.svg + s, h: g.bottom, beat: b };
}
function levelBeat(phi) {
  const b = leftBeat({}), c = closeUp(b, phi, { h: 170, s: 2, key: 'level', shift: [0, 10] });
  const g = graph(b, { y: 220, h: 152, ...LOW, wash: 'gradient', now: phi, id: 'level' }), x = g.X(0.735 * b.T);
  return { s: c.svg + g.svg + `<g data-part="push">${text(x, g.Y(22), 'almost level', 'sm b')}${text(x, g.Y(22) + 23, 'a few mmHg', 'xs muted')}${text(x, g.Y(22) + 43, 'is enough', 'xs muted')}</g>`, h: g.bottom, beat: b };
}

/* ---------- When it narrows ---------- */
// One slow swing of the valve: shut, open, shut.
const swing = t => clamp(Math.sin(Math.PI * clamp((t - 0.08) / 0.84, 0, 1)) * 1.5, 0, 1);
function faceBeat(phi, t) {
  const k = swing(t), a = mitralFace(122, 150, 92, { open: k }), b = mitralFace(358, 150, 92, { open: k, fused: 0.85 });
  let s = text(122, 34, 'healthy', 'sm b') + text(358, 34, 'scarred', 'sm b') + a.svg + b.svg;
  s += `<g data-part="corner">${text(358, 292, 'corners stuck together', 'sm b')}${leader([320, 272], b.at.left, { elbow: false })}${leader([396, 272], b.at.right, { elbow: false })}</g>`;
  s += `<g data-part="hole">${text(122, 292, k > 0.5 ? 'opens to a wide oval' : 'shut along one seam', 'sm b')}</g>`;
  return { s: s + text(240, 326, 'the mitral valve from the atrium, looking down', 'xs muted'), h: 340 };
}
function domeBeat(phi, t) {
  const b = beatOf('narrow'), c = closeUp(b, FILLING, { h: 330, s: 2.9, key: 'dome', drift: t * 2, shift: [-34, 0], cords: 3.2 }), X = 356;
  let s = c.svg + plate('left atrium', c.pic([128, 98])[0], c.pic([128, 98])[1]) + `<g data-part="dome">${plate('domed leaflets', 400, 178)}${leader([332, 182], [c.at['mitral-posterior'][0], c.at['mitral-posterior'][1]], { elbow: false })}</g>`;
  s += `<g data-part="cords">${plate('thick, short', 84, 292)}${plate('cords', 84, 316)}${leader([138, 296], c.at['chordae-front'], { elbow: false })}</g><g data-part="jet">${plate('the jet', 412, 304)}${leader([376, 300], c.pic([150, 158]), { elbow: false })}</g>`;
  return { s: s + text(240, 354, 'diastole: the ventricle filling through a small hole', 'sm b'), h: 366 };
}
function gradientBeat(phi) {
  const b = beatOf('narrow'), c = closeUp(b, phi, { h: 178, s: 1.75, key: 'grad' });
  const g = graph(b, { y: 228, h: 152, max: 36, ticks: [0, 10, 20, 30], keys: ['lv', 'la'], wash: 'gradient', now: phi, id: 'grad' });
  const t = 0.71 * b.T, m = b.at(t), [ax, ay] = c.pic([146, 94]), [vx, vy] = c.pic([146, 157]);
  return { s: c.svg + plate('left atrium', ax, ay, 'sm b amber') + plate('left ventricle', vx, vy) + g.svg + `<g data-part="push">${text(g.X(t), g.Y((m.la + m.lv) / 2) + 6, 'the gradient', 'sm b blue')}</g>`, h: g.bottom, beat: b };
}
let AREAS = null;                                       // the model's mean gradient for each opening, solved once
function areaStill() {
  AREAS = AREAS || Array.from({ length: 24 }, (_, i) => { const a = 0.8 + i * 3.7 / 23; return [a, leftBeat({ mitralArea: a }).values.gradient]; });
  const X = a => 60 + (4.6 - a) / 3.9 * 396, Y = g => 252 - g / 16 * 186, at = a => { const i = AREAS.findIndex(p => p[0] >= a), [p, q] = [AREAS[Math.max(0, i - 1)], AREAS[i]]; return i < 1 ? q[1] : lerp(p[1], q[1], (a - p[0]) / (q[0] - p[0])); };
  let s = text(12, 24, 'average gradient, mmHg', 'xs muted', 'start') + [0, 5, 10, 15].map(g => `<path d="M60 ${f(Y(g))} H456" stroke="${g ? P.ui.rule : P.ui.ink}" stroke-width="${g ? 1 : 1.5}"/>${text(50, Y(g) + 6, g, 'xs muted', 'end')}`).join('');
  s += `<path d="${AREAS.map(([a, g], i) => `${i ? 'L' : 'M'}${f(X(a))} ${f(Y(g))}`).join(' ')}" fill="none" stroke="${P.ui.ink}" stroke-width="3" stroke-linejoin="round" data-part="curve"/>`;
  for (const [a, fused, word] of [[4, 0, '4'], [2, 0.42, '2'], [1, 0.86, '1']]) {
    const x = X(a), y = Y(at(a));
    s += `<path d="M${f(x)} ${f(y)} V262" stroke="${P.ui.ghost}" stroke-width="1.4" stroke-dasharray="4 4"/><circle cx="${f(x)}" cy="${f(y)}" r="5.5" fill="${P.ui.ink}"/>` + mitralFace(clamp(x, 60, 420), 306, 34, { open: 1, fused }).svg + text(clamp(x, 60, 420), 366, `${word} cm²`, 'sm b');
  }
  s += `<g data-part="double">${text(X(1) - 26, Y(at(1)) - 2, 'from 2 to 1 cm²,', 'sm b', 'end')}${text(X(1) - 26, Y(at(1)) + 20, `${r0(at(1) - at(2))} mmHg more push`, 'sm b', 'end')}</g>`;
  return { s: s + text(240, 392, 'opening of the valve', 'xs muted'), h: 402 };
}
function soundBeat(phi) {
  const b = beatOf('narrow'), c = closeUp(b, phi, { h: 196, s: 2.15, key: 'snd', shift: [0, 8] }), sn = sound(b, { y: 262, amp: 30, kind: 'mitralFlow', snap: true, now: phi, part: 'rumble' }), X = sn.X;
  const os = X(b.ev.mo + 0.037);
  let s = c.svg + sn.svg + phaseBracket(b, X, 466, 306, { mid: (os + 466) / 2 });
  s += `<g data-part="snap">${text(os - 6, 352, 'opening snap', 'sm b')}${leader([os, 334], [os, 288], { elbow: false })}</g><g data-part="rumble">${text(X(0.76 * b.T), 244, 'rumble', 'sm b amber')}</g><g data-part="swell">${text(12, 352, 'swells with the kick', 'sm b amber', 'start')}${leader([62, 334], [62, 284], { elbow: false, col: P.ui.amber })}</g>`;
  return { s, h: 364, beat: b };
}

/* ---------- What backs up behind it ---------- */
function clotBeat(phi, t) {
  const b = beatOf('narrow'), h = heart(b, 0.7, { x: 44, y: 18, s: 1.46, key: 'clot', drift: t, state: { inflow: 0.7 } }), n = heart(leftBeat({}), 0.7, { x: 44, y: 18, s: 1.46, key: 'clot0' });
  const curl = (x, y, r, a, dir) => { const p = q => `${f(h.pic([x, y])[0] + r * 1.46 * Math.cos(q))} ${f(h.pic([x, y])[1] + r * 1.46 * Math.sin(q))}`, a0 = a * dir; return `<path d="M${p(a0)} A${f(r * 1.46)} ${f(r * 1.46)} 0 1 ${dir > 0 ? 1 : 0} ${p(a0 + 4.6 * dir)}" fill="none" stroke="${P.ui.white}" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>`; };
  const clot = (x, y, r) => { const [cx, cy] = h.pic([x, y]); return `<path d="M${f(cx - r)} ${f(cy)} C${f(cx - r)} ${f(cy - r * 0.9)} ${f(cx - r * 0.2)} ${f(cy - r * 1.1)} ${f(cx + r * 0.3)} ${f(cy - r * 0.8)} C${f(cx + r * 1.2)} ${f(cy - r * 0.7)} ${f(cx + r * 1.1)} ${f(cy + r * 0.5)} ${f(cx + r * 0.5)} ${f(cy + r * 0.7)} C${f(cx)} ${f(cy + r * 1.1)} ${f(cx - r)} ${f(cy + r * 0.8)} ${f(cx - r)} ${f(cy)} Z" fill="${P.oxy.line}" stroke="${P.ui.panel}" stroke-width="1.5"/>`; };
  // a fragment's way out: through the valve, round the ventricle, up the aorta to a branch that feeds the head. The
  // way is drawn, so the still picture shows it too; the fragment ends in the branch.
  const way_ = [[186, 104], [162, 102], [143, 120], [143, 142], [134, 157], [118, 150], [103, 131], [90, 112], [78, 98], [75, 80], [81, 63], [92, 52], [95, 42], [94, 30]];
  const trail = `<path data-ghost="way" d="${smooth(way_.map(h.pic))}" fill="none" stroke="${P.ui.panel}" stroke-width="5" stroke-opacity=".5" stroke-linecap="round"/><path data-ghost="way" d="${smooth(way_.map(h.pic))}" fill="none" stroke="${P.ui.ink}" stroke-width="2.2" stroke-dasharray="2 6" stroke-linecap="round"/>`;
  const u = clamp((t - 0.15) / 0.75, 0, 1) * (way_.length - 1), i = Math.min(way_.length - 2, Math.floor(u)), v = u - i, at = [lerp(way_[i][0], way_[i + 1][0], v), lerp(way_[i][1], way_[i + 1][1], v)];
  let s = h.svg + artGhost(n.atrium(n.m.v, 0)) + curl(150, 92, 9, t * 6.28, 1) + curl(178, 90, 8, t * 6.28 + 2, -1) + `<g data-part="clot">${clot(188, 104, 9)}</g>` + trail + (t > 0.15 ? clot(at[0], at[1], 5.5) : '');
  s += `<g data-part="atrium">${text(330, 40, 'atrium stretched,', 'sm b', 'start')}${text(330, 62, 'blood slow', 'sm b', 'start')}</g><g data-part="clot">${tag('a clot', 350, 218, h.pic([191, 107]))}</g>`;
  s += `<g data-part="embolus">${tag(['a piece breaks', 'off and travels'], 342, 292, h.pic([134, 157]))}</g>` + text(12, 28, 'to the', 'xs b', 'start') + text(12, 48, 'head', 'xs b', 'start') + leader([54, 38], h.pic([91, 35]), { elbow: false });
  return { s: s + text(240, 388, 'dashed: a normal atrium. dotted: the way the piece takes', 'xs muted'), h: 400 };
}
function underfillBeat(phi) {
  const b = beatOf('tight'), n = leftBeat({}), h = heart(b, phi, { x: 8, y: 4, s: 1.02, key: 'und' });
  const g = graph(b, { y: 284, h: 94, max: 150, ticks: [0, 50, 100], keys: ['v'], unit: 'mL', ghost: n, now: phi, id: 'und', note: 'dashed: normal' });
  const s = h.svg + text(244, 36, 'the ventricle, beat by beat', 'sm b', 'start') + volumes([
    { words: 'full, before the squeeze', now: b.values.edv, was: n.values.edv, part: 'full' }, { words: 'sent out by the squeeze', now: b.values.forward, was: n.values.forward, part: 'sent' }], { x: 244, y: 76, w: 220, max: 140, gap: 62 });
  return { s: s + g.svg, h: g.bottom, beat: b };
}
function compareStill() {
  const row = (beat, phi, y, key, title, words, kind, snap, part) => {
    const h = heart(beat, phi, { x: 6, y, s: 0.72, key }), sn = sound(beat, { x0: 168, x1: 470, y: y + 96, amp: 26, kind, snap, part });
    const X = sn.X, x0 = kind === 'mitralFlow' ? X(beat.ev.mo) : X(0), x1 = kind === 'mitralFlow' ? 470 : X(beat.ev.ac), yb = y + 134;
    return h.svg + text(168, y + 26, title, 'sm b', 'start') + sn.svg + `<path d="M${f(x0)} ${yb - 6} v6 H${f(x1)} v-6" fill="none" stroke="${P.ui.ink}" stroke-width="1.4"/>${text(Math.min((x0 + x1) / 2, 396), yb + 22, words, 'xs')}`;
  };
  return { s: row(beatOf('narrow'), FILLING, 8, 'cmpa', 'stenosis: will not open', 'trouble in diastole', 'mitralFlow', true, 'rumble') + `<path d="M12 194 H468" stroke="${P.ui.rule}"/>` + row(leftBeat({ mitralLeak: 0.35, lvRemodel: 0.4, laRemodel: 0.6 }), 0.2, 206, 'cmpb', 'regurgitation: will not shut', 'trouble in systole', 'mitralLeak', false, 'whoosh'), h: 386 };
}

/* ---------- What changes it ---------- */
function narrowChange(e, w, t) {
  const b = sweep(scen({}), scen('tight'))(e), n = leftBeat({}), c = closeUp(b, FILLING, { h: 190, s: 2.15, key: 'nar', drift: t * 3, state: { inflow: 1 }, shift: [0, 4] });
  const g = graph(b, { y: 238, h: 134, max: 36, ticks: [0, 10, 20, 30], keys: ['lv', 'la'], wash: 'gradient', ghost: n, ghostKeys: ['la'], id: 'nar', note: 'dashed: normal' }), m = b.at(0.71 * b.T);
  const s = c.svg + g.svg + `<g ${fade(w)}>${plate('the opening shrinks', 112, 172, 'sm b blue')}${text(g.X(0.71 * b.T), g.Y((m.la + m.lv) / 2) + 6, 'the gradient', 'sm b blue')}</g>`;
  return { s, h: g.bottom, rows: rowsFor(b, n, [['Gradient while filling', way(b.values.gradient, n.values.gradient), 'across the valve']]) };
}
// Pressure in the lung veins on a scale: grey as it was, blue what it has risen by. The scale turns the colour of the fluid
// where fluid starts to leave the vessels, and deeper where it reaches the air sacs.
function lungScale(now, was, walls, sacs, y) {
  const X = p => 34 + p * 13.9, end = 466, H = 13, box = (a, z, fill, more = '') => `<rect x="${f(a)}" y="${y}" width="${f(Math.max(0, z - a))}" height="${H}" fill="${fill}"${more}/>`;
  let s = text(X(0), y - 10, 'lung veins, mmHg', 'xs b', 'start') + text(X(walls) - 8, y - 10, 'fluid in the', 'xs muted', 'end') + text((X(walls) + X(sacs)) / 2, y - 10, 'walls', 'xs muted') + text((X(sacs) + end) / 2, y - 10, 'air sacs', 'xs muted');
  s += box(X(0), X(walls), P.ui.panel) + box(X(walls), X(sacs), P.exudate.base, ' fill-opacity=".55"') + box(X(sacs), end, P.exudate.base);
  s += `<rect x="${f(X(0))}" y="${y + 3}" width="${f(X(was) - X(0))}" height="${H - 6}" fill="${P.ui.ghost}"/><rect data-part="rise" x="${f(X(was))}" y="${y + 3}" width="${f(X(now) - X(was))}" height="${H - 6}" fill="${P.ui.blue}"/>`;
  s += `<rect x="${f(X(0))}" y="${y}" width="${f(end - X(0))}" height="${H}" fill="none" stroke="${P.ui.ink}" stroke-width="1.4"/>`;
  return s + [0, 10, walls, sacs].map(p => `<path d="M${f(X(p))} ${y + H} v5" stroke="${P.ui.ink}" stroke-width="1.4"/>${text(X(p), y + H + 21, p, 'xs muted')}`).join('');
}
function lungChange(_, words, t) {
  const e = closed(t), b = sweep(scen({}), scen('backed'), 10, closing)(e), n = leftBeat({}), p = b.values.lung, walls = cited('lung-walls').low, sacs = cited('lung-sacs').low, fluid = fluidAt(p, walls, sacs);
  const h = heart(b, FILLING, { x: 4, y: 26, s: 1.06, key: 'lun', drift: t * 3, state: { inflow: 1 } }), swell = clamp((p - n.values.lung) / (sacs - n.values.lung), 0, 1);
  const sac = alveolus({ x: 364, y: 142, r: 70, fluid: 0.42 * fluid.sacs, key: 'lun', mouth: -90, flip: true }), cap = alveolarCapillary({ around: sac, w: 10 + 9 * swell, key: 'lunc', net: false });
  // fluid in the lung's walls: a cuff round the vessel, under it and the sac
  const R = 88 + 9 * swell, arc = [-42, 222].map(a => `${f(364 + R * Math.cos(a * Math.PI / 180))} ${f(142 + R * Math.sin(a * Math.PI / 180))}`), cuff = w_ => `<path d="M${arc[0]} A${f(R)} ${f(R)} 0 1 1 ${arc[1]}" fill="none" stroke-linecap="round" stroke-width="${f(w_)}"`, k = 24 * fluid.walls;
  const y0 = h.pic([246, 90]), seen = clamp(t / 0.08, 0, 1), say = fluid.sacs > 0 ? 'fluid seeps in' : 'fluid leaves the vessels';
  let s = h.svg + `<g data-part="edema">${k > 0.5 ? `${cuff(k + 2.4)} stroke="${P.exudate.line}"/>${cuff(k)} stroke="${P.exudate.base}"/>` : ''}</g>` + cap.svg + sac.svg + text(364, 22, 'an air sac in the lung', 'xs b');
  s += `<g ${fade(clamp((e - 0.25) * 5, 0, 1))}><g data-part="congestion">${blueArrow([y0[0] + 6, y0[1] + 14], [272, y0[1] + 30])}${text(12, 289, 'pressure backs up: lung vessels swell', 'sm b blue', 'start')}</g></g>`;
  s += `<g ${fade(fluid.walls * 3)}><g data-part="edema">${text(364, 268, say, 'sm b blue')}${fluid.sacs > 0 ? leader([364, 250], [364, 192], { elbow: false, col: P.ui.blue }) : ''}</g></g>`;
  s += `<g ${fade(seen)}>${lungScale(p, n.values.lung, walls, sacs, 326)}</g>`;
  return { s, h: 364, rows: [['Pressure in the lung veins', way(p, n.values.lung), `near ${r0(p)} mmHg in this model`], ['Fluid in the lungs', fluid.walls > 0.02 ? 'up' : 'same', fluid.sacs > 0 ? 'in the walls and the air sacs' : 'in the walls, not yet in the air sacs']] };
}
const WIN = [-0.1, 1.9];
function fastChange(e, w, t) {
  const b = sweep(scen('narrow'), scen('fast'), 10)(e), n = beatOf('narrow'), c = closeUp(b, FILLING, { h: 172, s: 2, key: 'fas', drift: t * (3 + 3 * e), state: { inflow: 1 }, shift: [0, 8] });
  const g = graph(b, { y: 222, h: 146, max: 48, ticks: [0, 20, 40], keys: ['lv', 'la'], wash: 'gradient', ghost: n, ghostKeys: ['la'], win: WIN, phases: false, id: 'fas', note: 'dashed: before' });
  const s = c.svg + g.svg + `<g ${fade(w)}>${plate('less time to fill each beat', 240, 158, 'sm b blue')}</g>` + text(g.x0, g.bottom + 20, 'two seconds', 'xs muted', 'start') + text(g.x1, g.bottom + 20, `${r0(b.set.hr)} beats a minute`, 'xs b', 'end');
  return { s, h: g.bottom + 30, head: 'Compared with a slower rate', rows: [['Time to fill, each beat', way(b.values.fillTime, n.values.fillTime), 'shorter'], ['Gradient', way(b.values.gradient, n.values.gradient), 'blood crosses faster'], ...rowsFor(b, n)] };
}
const GAPS = [0.62, 0.47, 0.72, 0.5];                   // the uneven beats of atrial fibrillation, in seconds
let RUNS = null;
function fibChange(e, w, t) {
  RUNS = RUNS || GAPS.map(T => sweep(scen('narrow'), { ...scen('narrow'), atrial: 0, hr: 60 / T }, 8));
  const run = chain(RUNS.map(r => r(e))), n = beatOf('narrow'), b = sweep(scen('narrow'), scen('fibrillation'))(e);
  const c = closeUp(b, FILLING, { h: 172, s: 2, key: 'fib', drift: t * 3, state: { inflow: 1 }, shift: [0, 8] });
  const g = graph(run, { y: 222, h: 146, max: 40, ticks: [0, 20, 40], keys: ['lv', 'la'], wash: 'gradient', ghost: n, ghostKeys: ['la'], win: [0, 2.3], phases: false, id: 'fib', note: 'dashed: before' });
  // the quiver: small ripples along the atrium's roof
  const q = e > 0.3 ? `<g data-part="quiver">${[0, 1, 2, 3].map(i => { const [x, y] = c.pic([132 + i * 17, 84 + Math.sin(t * 90 + i * 2) * 1.2]); return `<path d="M${f(x - 12)} ${f(y)} q6 -7 12 0 t12 0" fill="none" stroke="${P.ui.white}" stroke-width="2.6" stroke-linecap="round" opacity="${f(clamp((e - 0.3) * 2, 0, 1))}"/>`; }).join('')}</g>` : '';
  const s = c.svg + q + g.svg + `<g ${fade(w)}>${plate('no kick, uneven beats', 240, 158, 'sm b blue')}</g>` + text(g.x0, g.bottom + 20, 'just over two seconds', 'xs muted', 'start');
  return { s, h: g.bottom + 30, head: 'Compared with a steady rhythm', rows: rowsFor(b, n, [['The atrium\'s last push', e > 0.05 ? 'down' : 'same', 'gone']]) };
}
function rightChange(e, w) {
  const h = heartSection({ x: 122, y: 30, s: 1.12, valves: { mitral: 0.28, tricuspid: 1 }, volume: { lv: 0.86, rv: 1 + 0.3 * e }, emphasis: ['mitral', 'tricuspid'], key: 'rgt' }), was = placer({ x: 122, y: 30, s: 1.12 }).mapD(sectionGeometry.cavity('rv', 1));
  let s = h.svg + `<g ${fade(e)}>${artGhost(was)}</g>`;
  s += `<g ${fade(w)}><g data-part="lungs">${text(396, 66, '1. lungs:', 'sm b blue', 'start')}${text(396, 88, 'high', 'sm b blue', 'start')}${text(396, 110, 'pressure', 'sm b blue', 'start')}</g><g data-part="rv">${text(12, 300, '2. right ventricle', 'sm b blue', 'start')}${text(12, 322, 'strains, widens', 'sm b blue', 'start')}${leader([150, 304], h.at.rv, { elbow: false, col: P.ui.blue })}</g><g data-part="veins">${text(12, 60, '3. body veins', 'sm b blue', 'start')}${text(12, 82, 'fill up', 'sm b blue', 'start')}${leader([110, 66], h.at.svc, { elbow: false, col: P.ui.blue })}</g></g>`;
  return { s, h: 366, rows: [['Pressure in the lung arteries', e > 0.05 ? 'up' : 'same', 'over months to years'], ['Right ventricle', e > 0.05 ? 'up' : 'same', 'larger, then weaker'], ['Pressure in the body\'s veins', e > 0.5 ? 'up' : 'same', 'neck, liver and ankles swell']] };
}

const BEFORE = 'atrial kick';                          // what the player says until the squeeze shuts the mitral valve
const scenes = {
  open: beating('The left heart cut open while it fills. Blood streams from the pulmonary veins into the left atrium, through the wide-open mitral valve and into the relaxed left ventricle. Labels name each part.', openBeat, { rest: 0.4, duration: 3600 }),
  waves: beating('The mitral valve enlarged through one beat, and below it the flow through the valve against time. A tall wave of early filling comes just after systole; flow then dies away; a second, smaller wave, the atrial kick, comes just before the next squeeze.', wavesBeat, { before: BEFORE, rest: 0.68 }),
  level: beating('Pressures through one beat with a healthy mitral valve, on a scale of 0 to 30. In diastole the left atrium\'s amber line and the left ventricle\'s dark line run almost together, with only a sliver shaded between them. Above, the valve hangs wide open.', levelBeat, { before: BEFORE, rest: 0.68 }),
  face: beating('Two mitral valves seen from the atrium, opening and closing together. The healthy one opens to a wide oval. The scarred one, its corners stuck together, opens only to a short slot in the middle.', faceBeat, { rest: 0.5, duration: 4200 }),
  dome: beating('A narrowed mitral valve enlarged while the ventricle fills. Its thick leaflets bulge toward the ventricle in a dome with a small hole at the bottom, held by short, thick cords. Blood gathers above the hole and shoots through it as a spreading jet.', domeBeat, { rest: 0.35, duration: 3600 }),
  gradient: beating('Pressures through one beat with a narrow mitral valve. The left atrium\'s amber line stays well above the ventricle\'s dark line from the moment the valve opens until it shuts, and the band between them is shaded: the gradient.', gradientBeat, { before: BEFORE, rest: 0.72 }),
  area: still('A curve of the average pressure gradient against the size of the mitral opening. From 4 square centimetres down to 2 it rises by about 2 mmHg; from 2 down to 1 it rises by about 5. Three small valves below show the openings, the smallest a short slot.', areaStill),
  sound: beating('The narrow mitral valve enlarged, with the sound of the beat below. After the second heart sound comes a short opening snap, then an amber rumble through diastole that fades and swells again just before the next first heart sound.', soundBeat, { before: BEFORE, rest: 0.72 }),
  clot: beating('The left heart with an enlarged left atrium, past a dashed outline of its normal size. Slow swirls turn in it and a dark clot sits against its wall. A small piece travels through the mitral valve, the left ventricle and the aorta into a branch that feeds the head.', clotBeat, { rest: 0.5, duration: 7000 }),
  underfill: beating('The left heart with a narrow mitral valve, through one beat. Bars show the left ventricle less full before each squeeze, and less blood sent out, than their dashed normal outlines. Below, the ventricle\'s volume peaks under the dashed normal line.', underfillBeat, { before: BEFORE, rest: 0.72 }),
  compare: still('Two left hearts with the sound of each. Above, a narrow mitral valve jets into the ventricle, and its rumble falls in diastole. Below, a leaking mitral valve jets into the atrium, and its murmur fills systole.', compareStill),
  obstruction: changing('The mitral valve enlarged while the ventricle fills. Its leaflets thicken and their tips draw together until blood passes as a thin jet. Below, the atrium\'s pressure lifts away from the ventricle\'s and past its dashed normal line, and the gradient between them is shaded.', narrowChange, { stages: [[0, 'healthy'], [0.1, 'the valve scars'], [0.8, 'a gradient all through filling']] }),
  pulmonary: changing('The left heart with a narrowing mitral valve, joined to an air sac in the lung wrapped in a capillary. As pressure backs up from the atrium the capillary swells. A scale below shows the pressure in the lung veins: past 20 fluid gathers around the capillary, and past 25 it pools at the bottom of the air sac.', lungChange, { stages: STAGES, duration: 7000 }),
  fast: changing('Pressures over two seconds with a narrow mitral valve, as the heart speeds up. The beats crowd together, each filling time gets shorter, and the atrium\'s line and the shaded gradient rise above the dashed line of the slower rate.', fastChange, { stages: [[0, '72 a minute'], [0.1, 'the heart speeds up'], [0.8, 'less time to fill']] }),
  af: changing('Pressures over just over two seconds with a narrow mitral valve, as atrial fibrillation begins. The sharp peak before each squeeze disappears, the beats come at uneven gaps, and the atrium\'s line stays high. Above, the atrium\'s wall ripples.', fibChange, { stages: [[0, 'steady rhythm'], [0.1, 'fibrillation begins'], [0.8, 'no kick, less time']] }),
  right: changing('The whole heart from the front. As pressure stays high in the lungs, the right ventricle widens. Numbered blue words follow the strain backward: the lungs, then the right ventricle, then the veins of the body.', rightChange, { stages: [[0, 'left-sided trouble only'], [0.1, 'pressure stays high in the lungs'], [0.8, 'the right heart strains']] }),
};

function tabPicture(b, n, phi) {
  const h = heart(b, phi, { x: 8, y: 4, s: 1.05, key: 'tab' }), g = graph(b, { y: 286, h: 92, max: 60, ticks: [0, 20, 40, 60], keys: ['lv', 'la'], wash: 'gradient', ghost: n, ghostKeys: ['la'], now: phi, id: 'tab', note: 'dashed: normal' }), v = b.values;
  const s = h.svg + mitralFace(310, 74, 44, { open: 1, fused: clamp((4.6 - b.set.mitralArea) / 4, 0, 1) }).svg + text(374, 70, `${b.set.mitralArea} cm²`, 'sm b', 'start') + text(374, 92, 'when open', 'xs muted', 'start') + volumes([{ words: 'sent out each beat', now: v.forward, was: n.values.forward }], { x: 250, y: 162, w: 214, max: 110 }) + g.svg;
  return { s, h: g.bottom, label: `The left heart of the teaching model at one moment of the beat, with a mitral valve that opens to ${b.set.mitralArea} square centimetres, shown again from the atrium's side. A bar compares the blood sent out with a normal valve; below, pressures in the atrium and ventricle with the gradient shaded.` };
}
const results = b => { const v = b.values; return [
  ['Average gradient', `${v.gradient.toFixed(1)} mmHg`], ['Atrium, average', `${r0(v.laMean)} mmHg`], ['Lung veins, average', `${r0(v.lung)} mmHg`], ['Time open each beat', `${v.fillTime.toFixed(2)} s`],
  ['Ventricle, full', `${r0(v.edv)} mL`], ['Sent out', `${r0(v.forward)} mL a beat`], ['Output', `${v.output.toFixed(1)} L/min`], ['Aorta', `${r0(v.sys)}/${r0(v.dia)} mmHg`]]; };
lesson({ scenes, ...valveTabs({ picture: tabPicture, results, moment: FILLING, needs: ['narrow', 'tight', 'backed', 'fast', 'fibrillation'], extra: b => ({ area: b.set.mitralArea }) }) });
