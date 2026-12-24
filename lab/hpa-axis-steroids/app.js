// Lesson 15: The HPA axis and steroids. The kit (/lab/kit/kit.js) runs the page; this file draws the pictures from
// the illustrative model in model.js (window.HPAModel) and runs the Clinical values and Explore freely tabs.
//
// Expected behaviour:
//   - Every picture is 480 wide and at most 420 tall, set in the kit's type (20 / .sm 18 / .xs 17).
//   - The axis picture (steps 6 to 17, Clinical values, Explore freely) keeps the order of Lesson 14's
//     thyroid axis, so the two loops read as one pattern: hypothalamus, CRH, pituitary, ACTH, adrenal cortex, then
//     cortisol and aldosterone into the blood; the brake runs back up the left edge; level bars for ACTH, cortisol
//     and aldosterone sit on the right; the body (blood sugar, potassium) runs along the bottom.
//   - Steps 6, 7 and 11 loop: hormone flows down the chain and the brake signal flows back up. Steps 8, 9 and 10
//     play once: stress turns the chain up and the brake holds it; a level moves, the brake answers, CRH and ACTH
//     follow, and cortisol returns.
//   - Each "What changes it" step morphs from where it starts (normal, or the disease a drug treats) at t = 0 to the
//     changed loop at t = 1, over dashed marks for normal, and says on the picture which levels rise or fall and what
//     the brake does. Primary and secondary adrenal insufficiency differ by ACTH (high or low) and potassium.
import { lesson } from '/lab/kit/kit.js';
import { f, clamp, lerp, ease, span, svg, text, readout as readoutList } from '/lab/kit/draw.js';
import { P, mix, textWidth } from '/lab/kit/art/core.js';
import { axes as chartAxes, curve as chartCurve, band as chartBand } from '/lab/kit/art/chart.js';
import { axis as axisArt, AXIS_H, CHAIN_H } from './axis.js';
import { glandsPicture, GLANDS_H, cortisolPicture, CORTISOL_H, fuelPicture as fuelArt, FUEL_H, inflamPicture as inflamArt, INFLAM_H, aldoPicture, ALDO_H } from './steps.js';

const HM = window.HPAModel;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
// The settled axis, with the cortex's own aldosterone (what the aldosterone bar shows) beside the total signal M.
const view = p => ({ ...HM.settle(p), ald: Math.max(0, p.cap) * Math.max(0, p.aldo) });
const NORMAL_P = HM.build('normal');
const NV = view(NORMAL_P);
const REPLACE = { exoM: 0.8 };     // fludrocortisone at a replacing amount: aldosterone's effect back to about normal

/* ---------- The pictures: the axis (axis.js) and the concept pictures (steps.js) ---------- */
const SIGNAL_SPAN = Math.log(5), BODY_SPAN = Math.log(1.8);
const USUAL = [0.75, 1.33];          // the illustrative usual zone for CRH, ACTH, cortisol and aldosterone (no source gives a range)
let BANDS = null;                    // blood sugar, sodium, potassium: from clinical-values.json, relative to the model's normal
const FALLBACK = { glucose: [0.82, 1.18], sodium: [0.966, 1.034], potassium: [0.82, 1.18] };
const bandOf = k => (k === 'glucose' || k === 'sodium' || k === 'potassium') ? (BANDS || FALLBACK)[k] : USUAL;
const spanOf = k => (k === 'glucose' || k === 'potassium' || k === 'sodium') ? BODY_SPAN : SIGNAL_SPAN;
// Where a level sits along its bar, 0 to 1: the log of the level against its span, normal in the middle.
const meterPos = (k, r) => 0.5 + 0.5 * clamp(Math.log(Math.max(r, 1e-6)) / spanOf(k), -1, 1);
const axis = (v, o = {}) => axisArt(v, { ...o, meterPos, bandOf });

const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;

/* ---------- Build the loop: the step pictures ---------- */
// Moving: cortisol rises and falls; the liver's new glucose, and so blood sugar, follows it.
function fuelPicture(t) {
  const E = t < .5 ? lerp(1, 1.8, ease.inOut(span(t, .08, .38))) : lerp(1.8, 1, ease.inOut(span(t, .58, .9)));
  const gl = Math.pow(E, 0.4);
  const pos = r => 66 + meterPos('glucose', r) * 348, [lo, hi] = bandOf('glucose');
  return fuelArt(t, { E, gl, sugarPos: pos, sugarBand: [pos(lo), pos(hi)] });
}
// Moving: cortisol rises, and the swelling, redness and immune cells calm; it falls, and they flare.
function inflamPicture(t) {
  const E = t < .45 ? lerp(1, 2, ease.inOut(span(t, .06, .35))) : t < .8 ? lerp(2, .5, ease.inOut(span(t, .45, .7))) : lerp(.5, 1, ease.inOut(span(t, .82, .96)));
  const inf = clamp(Math.pow(E, -0.9), .3, 2.2);
  return inflamArt(t, { E, inf });
}

/* ---------- The feedback, played once ---------- */
// Cortisol is pushed away from normal; the brake answers at once; CRH and ACTH follow; the cortex follows them and cortisol returns.
function feedback(dir, t) {
  const far = dir > 0 ? 1.8 : .5;
  const E = t < .5 ? lerp(1, far, ease.inOut(span(t, .08, .26))) : lerp(far, 1, ease.inOut(span(t, .6, .92)));
  const lagE = t < .5 ? lerp(1, far, ease.inOut(span(t, .26, .44))) : lerp(far, 1, ease.inOut(span(t, .62, .94)));
  const q = HM.open(NORMAL_P, lagE), burst = dir > 0 ? 2.2 : .35;
  const out = t < .28 ? lerp(1, burst, ease.inOut(span(t, .04, .18))) : lerp(burst, HM.drive(q.acth), ease.inOut(span(t, .28, .42)));
  const v = { ...NV, E, cortisol: E, release: out, crh: q.crh, acth: q.acth, glucose: Math.pow(E, .4) };
  const up = dir > 0;
  const lines = [
    [span(t, .1, .18), up ? '1  a burst from the cortex: cortisol runs high' : '1  the cortex dips: cortisol runs low'],
    [span(t, .2, .28), up ? '2  the brake tightens' : '2  the brake eases'],
    [span(t, .32, .42), up ? '3  CRH and ACTH fall' : '3  CRH and ACTH rise'],
    [span(t, .58, .68), up ? '4  the cortex slows: cortisol falls back' : '4  the cortex speeds up: cortisol climbs back'],
  ];
  // The cortisol arrow shows what the cortex puts out at this moment (the burst, then what ACTH asks for); the bar shows the blood level.
  let b = axis(v, { show: ['hyp', 'crh', 'pit', 'acth', 'gland', 'out', 'blood', 'brake', 'meters'], ghost: NV, from: NV });
  b += lines.map(([a, w], i) => `<g ${fade(a)}>${text(8, 351 + i * 21, w, i === 3 ? 'xs b blue' : 'xs b', 'start')}</g>`).join('');
  return b;
}
// Long stress: the hypothalamus is pushed, CRH jumps, ACTH and cortisol follow, and the brake holds the rise in check.
function stressPicture(t) {
  const fin = view({ ...NORMAL_P, stress: 2.5 });
  const s = lerp(1, 2.5, ease.inOut(span(t, .08, .26)));
  const E = lerp(1, fin.E, ease.inOut(span(t, .32, .7)));
  const crh = s / E, acth = crh / Math.sqrt(E);
  const v = { ...NV, E, cortisol: E, crh, acth, glucose: Math.pow(E, .4), p: { ...NORMAL_P, stress: s } };
  const lines = [
    [span(t, .1, .2), '1  stress: the hypothalamus sends more CRH'],
    [span(t, .24, .34), '2  the pituitary sends more ACTH'],
    [span(t, .4, .52), '3  more cortisol, and blood sugar climbs'],
    [span(t, .66, .78), '4  the brake holds the rise in check'],
  ];
  let b = axis(v, { show: ['hyp', 'crh', 'pit', 'acth', 'gland', 'out', 'blood', 'brake', 'meters'], rows: ['acth', 'cortisol', 'glucose'], ghost: NV, from: NV, marks: { stress: span(t, .05, .15) } });
  b += lines.map(([a, w], i) => `<g ${fade(a)}>${text(8, 351 + i * 21, w, i === 3 ? 'xs b blue' : 'xs b', 'start')}</g>`).join('');
  return b;
}

/* ---------- What changes it ---------- */
const CHANGES = {
  cushing: { from: () => HM.build('normal'), to: () => HM.build('cushing'), marks: k => ({ tumor: k }), pitCause: 'tumor: extra ACTH', note: 'the brake tightens: CRH falls, but ACTH stays high' },
  addison: { from: () => HM.build('normal'), to: () => HM.build('addison'), marks: k => ({ damage: k }), cortexCause: 'destroyed', note: 'cortisol low, so the brake eases: CRH and ACTH climb' },
  secondary: { from: () => HM.build('normal'), to: () => HM.build('secondary'), marks: k => ({ pitfail: k }), pitCause: 'damaged', note: 'too little ACTH: cortisol falls, aldosterone carries on' },
  glucocorticoid: { from: () => HM.build('normal'), to: () => HM.build('normal', ['glucocorticoid']), marks: k => ({ drugG: k }), note: 'a steroid tablet tightens the brake: own cortisol falls' },
  mineralocorticoid: { from: () => HM.build('addison'), to: () => ({ ...HM.build('addison'), ...REPLACE }), marks: k => ({ damage: 1, drugM: k }), cortexCause: 'destroyed', note: 'the tablet acts like aldosterone: potassium falls back' },
  inhibitor: { from: () => HM.build('cushing'), to: () => HM.build('cushing', ['inhibitor']), marks: k => ({ tumor: 1, block: k }), cortexCause: 'blocked', note: 'less cortisol eases the brake: ACTH climbs higher still' },
};
const TITLE = { cushing: 'Cushing’s disease', addison: 'Addison’s disease', secondary: 'Secondary adrenal insufficiency', glucocorticoid: 'A glucocorticoid drug', mineralocorticoid: 'A mineralocorticoid drug for Addison’s disease', inhibitor: 'A steroid synthesis inhibitor for Cushing’s disease' };
const AGAINST = { mineralocorticoid: 'untreated Addison’s disease', inhibitor: 'untreated Cushing’s disease' };
const WHERE = {
  cushing: 'A red-ringed tumor swells in the front lobe of the pituitary and the ACTH arrow thickens, ignoring the brake. The cortex answers with a thick cortisol arrow, ACTH and cortisol climb above their usual zones and blood sugar rises. The brake line thickens and the CRH arrow thins, while aldosterone and potassium stay usual.',
  addison: 'Red crosses mark the destroyed adrenal cortex, which pales and shrinks round its core. Its cortisol and aldosterone arrows thin and both bars fall below their usual zones. The brake line thins, the CRH and ACTH arrows swell and ACTH climbs high. Blood sugar falls and potassium rises above its band.',
  secondary: 'Red crosses mark the damaged front lobe of the pituitary, greyed. The ACTH arrow thins and ACTH falls low, so the healthy cortex sends out a thin cortisol arrow and cortisol falls low; blood sugar falls. The aldosterone arrow keeps its normal width and potassium stays in its band. The brake line thins and the CRH arrow swells.',
  glucocorticoid: 'A purple steroid tablet sits below the blood with an arrow into it, and purple molecules of the drug fill the blood. The brake line thickens with the drug, the CRH and ACTH arrows thin, ACTH falls low and the body’s own cortisol arrow thins as its bar falls below the usual zone. Blood sugar rises.',
  mineralocorticoid: 'The cortex stays destroyed. A purple tablet of a drug that acts like aldosterone sits below the blood with an arrow into it; the body’s own aldosterone stays low, but potassium falls back into its band. Cortisol stays low, ACTH stays high and blood sugar stays low.',
  inhibitor: 'Red block signs appear on the cortex, under a pituitary that still holds its tumor. The cortisol arrow thins and cortisol falls back into its usual zone, with blood sugar. The brake line thins, the CRH arrow widens back and ACTH, already high from the tumor, climbs higher still.',
};
function change(kind) {
  const c = CHANGES[kind];
  return {
    duration: 2800,
    render(t) {
      const p0 = c.from(), start = view(p0), k = ease.inOut(t);
      const v = view(HM.mix(p0, c.to(), k)), a = span(t, .5, .85), km = Math.min(1, k * 1.6);
      const word = (x, x0) => Math.abs(Math.log(x / x0)) > .2 ? (x > x0 ? '↑ more' : '↓ less') : '';
      const opt = {
        ghost: NV, from: start, marks: c.marks(km), crhWord: word(v.crh, start.crh), acthWord: word(v.acth, start.acth),
        brakeWord: Math.abs(v.E - start.E) > .15 ? (v.E > start.E ? 'tightens' : 'eases') : '',
        pitCause: c.pitCause ? [c.pitCause, km] : null, cortexCause: c.cortexCause ? [c.cortexCause, c.marks(0).damage ? 1 : km] : null, note: a > 0 ? c.note : '',
      };
      const label = `${TITLE[kind]}, drawn over dashed marks for normal. ${WHERE[kind]}`;
      return { svg: svg(label, axis(v, opt), { h: AXIS_H }), readout: readoutOf(v, start, AGAINST[kind] ? `Compared with ${AGAINST[kind]}` : 'Compared with normal') };
    }
  };
}
function trend(a, b, up = 'higher', down = 'lower') { const r = (a + 1e-6) / (b + 1e-6); return r > 1.07 ? ['up', up] : r < .935 ? ['down', down] : ['same', 'about the same']; }
const ROW_NAMES = [['crh', 'CRH'], ['acth', 'ACTH'], ['cortisol', 'Cortisol made by the body'], ['ald', 'Aldosterone made by the body'], ['glucose', 'Blood sugar'], ['potassium', 'Potassium']];
const compareRows = (v, ref) => ROW_NAMES.map(([k, name]) => [name, ...trend(v[k], ref[k])]);
const readoutOf = (v, ref, head) => readoutList(compareRows(v, ref), head);
const describe = (v, ref) => compareRows(v, ref).map(([k, , w]) => `${k.toLowerCase()} ${w}`).join('; ');

/* ---------- The lesson's scenes, one per step kind ---------- */
const loopScene = (label, opt, ms = 3000) => ({ duration: ms, loop: true, render: t => svg(label, axis(NV, { ...opt, flowT: t * 2 }), { h: opt.h || AXIS_H }) });
const scenes = {
  glands: () => svg('The head and trunk from the front with both kidneys in place, each with a small golden adrenal gland on top like a cap. A lens enlarges one gland, cut open where it sits on the top of its kidney: a thick golden outer layer, the cortex, wrapped all the way round a thin red-brown core, the medulla.', glandsPicture(), { h: GLANDS_H }),
  cortisol: { duration: 4000, loop: true, render: t => svg('One cell of the adrenal cortex, with a nucleus, yellow fat droplets that store cholesterol, and mitochondria. Cholesterol leaves a droplet, passes a mitochondrion and comes out as cortisol, a molecule of four joined rings, which crosses the cell’s membrane into the capillary below and drifts away in the blood.', cortisolPicture(t), { h: CORTISOL_H }) },
  fuel: { duration: 6000, render: t => svg('An artery carries cortisol to the liver, and building blocks of muscle protein run to the liver from a muscle. New glucose leaves the liver’s lower edge into the blood below. As cortisol rises more of everything flows and the blood sugar bar slides up; as it falls back they settle again.', fuelPicture(t), { h: FUEL_H }) },
  inflam: { duration: 7000, render: t => svg('Skin cut across, with a capillary in it carrying cortisol. Inflammation shows as a red swelling with heat lines over it, leaked fluid and immune cells that have left the capillary. As cortisol rises the swelling sinks below a dashed outline of its usual height and the redness and immune cells fade; as cortisol falls it swells above the outline, fiercer; then it returns to usual.', inflamPicture(t), { h: INFLAM_H }) },
  aldo: { duration: 4000, loop: true, render: t => svg('The adrenal gland on top of its kidney sends a green aldosterone arrow to a kidney cut in half. A small square on it is enlarged: two kidney tubule cells between the urine above and the blood below. Aldosterone enters the cells from the blood; sodium passes from the urine through the cells into the blood, kept, while potassium passes from the blood out into the urine. A note says aldosterone is set mainly by the kidney’s renin system, not the brain.', aldoPicture(t), { h: ALDO_H }) },
  pituitary: loopScene('A lens on the base of the brain, seen from the side: the pituitary hangs from the brain by its stalk and sits in a hollow of the bone. A pink ACTH arrow runs from its front lobe down to the adrenal gland, cut open; from the gland’s vein an amber cortisol arrow and a green aldosterone arrow run into the blood. On the right, blood tests for ACTH, cortisol and aldosterone each sit inside a green usual zone.', { show: ['pit', 'acth', 'gland', 'out', 'blood', 'meters'], h: CHAIN_H }),
  hypothalamus: loopScene('A lens on the base of the brain, seen from the side. The hypothalamus, the brain’s floor just above the pituitary, sends CRH down the pituitary’s stalk to its front lobe, which sends a pink ACTH arrow on to the adrenal cortex, which sends cortisol and aldosterone into the blood: a chain from brain to gland, with molecules flowing down it.', { show: ['hyp', 'crh', 'pit', 'acth', 'gland', 'out', 'blood', 'meters'], h: CHAIN_H }),
  stress: { duration: 7500, render: t => svg('Long stress, played once. A lightning bolt marks stress at the hypothalamus; the CRH arrow swells, then the ACTH arrow, then the cortisol arrow, and the ACTH and cortisol bars climb, with blood sugar after them. The amber brake line thickens and holds the rise in check, so CRH settles a little lower than its first jump. Four numbered lines name the steps.', stressPicture(t), { h: 420 }) },
  brake: { duration: 7500, render: t => svg('Negative feedback, played once. The cortex puts out a burst and cortisol runs high, above its usual zone; the amber brake line thickens; the CRH and ACTH arrows thin and ACTH falls low; then the cortex slows, cortisol falls back and everything returns to normal. Four numbered lines name the steps.', feedback(1, t), { h: 420 }) },
  lowbrake: { duration: 7500, render: t => svg('The feedback the other way. The cortex dips and cortisol runs low; the brake line thins; the CRH and ACTH arrows swell and ACTH rises high; then the cortex speeds up, cortisol climbs back and everything returns to normal. Four numbered lines name the steps.', feedback(-1, t), { h: 420 }) },
  whole: { duration: 3000, loop: true, render: t => svg('The whole axis. The hypothalamus sends CRH to the pituitary, the pituitary sends ACTH to the adrenal cortex, and the cortex sends cortisol and aldosterone into the blood, which set blood sugar and potassium. An amber brake line runs from the blood back up to the pituitary and hypothalamus. A blue box marks the ACTH and cortisol bars, read together, and a blue bracket marks blood sugar and potassium, the routine blood tests.', axis(NV, { flowT: t * 2, tests: true }), { h: AXIS_H }) },
  cushing: change('cushing'),
  addison: change('addison'),
  secondary: change('secondary'),
  glucocorticoid: change('glucocorticoid'),
  mineralocorticoid: change('mineralocorticoid'),
  inhibitor: change('inhibitor'),
};

/* ---------- Words for the sliders ---------- */
const capWords = v => v < 0.2 ? 'very little' : v < 0.6 ? 'much less than normal' : v < 0.9 ? 'less than normal' : v <= 1.1 ? 'normal' : 'more than normal';
const stressWords = v => v < 0.75 ? 'calmer than usual' : v <= 1.25 ? 'usual' : v <= 2 ? 'raised' : 'severe';
const tumorWords = v => v < 0.05 ? 'none' : v < 1.2 ? 'small' : v < 2.5 ? 'large' : 'very large';
const pitWords = v => v < 0.2 ? 'very little' : v < 0.6 ? 'much less than normal' : v < 0.9 ? 'less than normal' : v <= 1.1 ? 'normal' : 'more than normal';

/* ---------- Where a level sits against its band ----------
   The sources give only directions for diseases and drugs. In the Clinical values tab the model's level is printed as
   an illustrative number: its relative level × the middle of the quoted range, at the source's precision, always
   labelled as a teaching-model value, never as a sourced one. */
let data = null;
const SIGNALS = ['crh', 'acth', 'cortisol'], BLOODK = ['glucose', 'sodium', 'potassium'];
const LABEL = { crh: 'CRH', acth: 'ACTH', cortisol: 'cortisol', glucose: 'glucose', sodium: 'sodium', potassium: 'potassium' };
const NAME = { crh: 'CRH', acth: 'ACTH', cortisol: 'Cortisol', glucose: 'Glucose', sodium: 'Sodium', potassium: 'Potassium' };
const gyRaw = (k, rel) => Math.log(Math.max(rel, 1e-6)) / spanOf(k);
const place = (k, rel) => { const [lo, hi] = bandOf(k); return rel > hi + 1e-9 ? 'above' : rel < lo - 1e-9 ? 'below' : 'inside'; };
const SIGNAL_WORD = { above: 'high', below: 'low', inside: 'usual' };
const MID = {}, DEC = {};
const modelNumber = (k, rel) => (MID[k] * rel).toFixed(DEC[k]);
const PLACE_ARROW = { inside: '↔', above: '↑', 'far above': '⇈', below: '↓', 'far below': '⇊' };
function farPlace(k, rel) { const w = place(k, rel); return w !== 'inside' && Math.abs(gyRaw(k, rel)) >= 1 ? `far ${w}` : w; }
const levelWords = (k, rel, band = 'its healthy band') => { const w = farPlace(k, rel); return w === 'inside' ? `inside ${band}` : `${w} ${band}`; };
function bandWords(v) {
  return [...SIGNALS.map(k => `${NAME[k]} runs ${SIGNAL_WORD[place(k, v[k])]}.`), ...BLOODK.map(k => { const w = place(k, v[k]); return w === 'inside' ? `${NAME[k]} sits inside its healthy band.` : `${NAME[k]} sits ${w} its healthy band.`; })].join(' ');
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected increase', down: '↓ Expected decrease', none: '↔ Little or no change', variable: '↕ Variable' };
const hasRange = v => Number.isFinite(v.low) && Number.isFinite(v.high);
const barX = (k, rel) => f(200 + clamp(gyRaw(k, rel), -1, 1) * 170);
// Print a range as the source does: the high end keeps the low end's decimals (3.5 to 5.0).
const rangeEnds = v => { const d = (String(v.low).split('.')[1] || '').length; return [String(v.low), v.high.toFixed(d)]; };
const rangeText = v => rangeEnds(v).join(' to ');
const MARKS_OF = { cushing: { tumor: 1 }, addison: { damage: 1 }, glucocorticoid: { drugG: 1 }, mineralocorticoid: { drugM: 1 }, inhibitor: { block: 1 } };
function stateParams(id) {
  if (['cushing', 'addison', 'hyperaldo', 'hypoaldo', 'secondary'].includes(id)) return HM.build(id);
  if (HM.DRUGS[id]) return HM.build('normal', [id]);
  return HM.build('normal');
}
const cv = { state: 'normal', p: HM.build('normal'), custom: false };
function updateClinical() {
  $('#clinical-cap').value = cv.p.cap; $('#clinical-cap-label').textContent = capWords(cv.p.cap);
  $('#clinical-stress').value = cv.p.stress; $('#clinical-stress-label').textContent = stressWords(cv.p.stress);
  const cur = view(cv.p);
  const st = data?.states.find(s => s.id === cv.state);
  const label = `Illustrative model${st ? `, set to ${st.label}` : ''}${cv.custom ? ' and adjusted by hand' : ''}, drawn over dashed marks for normal. ${bandWords(cur)} Compared with normal: ${describe(cur, NV)}.`;
  $('#clinical-visual').innerHTML = svg(label, axis(cur, { ghost: NV, from: NV, marks: cv.custom ? {} : (MARKS_OF[cv.state] || {}) }), { h: AXIS_H });
  if (!data) return;
  for (const v of data.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const d = st?.shifts[v.id], dir = row.querySelector('.direction');
    dir.textContent = st ? (d ? `${DIRECTION[d]}, compared with ${st.comparedWith}` : 'No direction shown for this state; see the note under the selector') : '';
    dir.classList.toggle('quiet', !d);
    row.querySelector('.evidence').textContent = st && st.evidence?.[v.id] ? `Why: ${st.evidence[v.id]}` : '';
    if (!v.modelKey) continue;
    const k = v.modelKey, rel = cur[k], where = farPlace(k, rel);
    const reading = row.querySelector('.reading');
    reading.textContent = `${PLACE_ARROW[where]} ${modelNumber(k, rel)} ${v.unit}`;
    reading.dataset.rel = rel.toFixed(4);
    const x = barX(k, rel), marker = row.querySelector('.marker');
    marker.setAttribute('x1', x); marker.setAttribute('x2', x);
    row.querySelector('.status').textContent = `Illustrative teaching-model value, not a measurement and not from the source: ${where} typical range${where.startsWith('far') ? ', off the end of the bar' : ''}`;
    const cmp = row.querySelector('.compare'), cm = row.querySelector('.cmp-marker');
    if (st && !cv.custom) {
      const rx = barX(k, NV[k]);
      cmp.textContent = `Dashed line: model, normal (${place(k, NV[k])} typical range)`;
      cm.setAttribute('x1', rx); cm.setAttribute('x2', rx); cm.removeAttribute('visibility');
    } else { cmp.textContent = ''; cm.setAttribute('visibility', 'hidden'); }
  }
}
function setState(id) {
  cv.state = id; cv.custom = false; cv.p = stateParams(id);
  $('#clinical-state').value = id;
  const s = data?.states.find(x => x.id === id);
  $('#state-summary').textContent = s ? `${s.label}: ${s.summary} The model now shows this.${s.modelNote ? ' ' + s.modelNote : ''}` : 'Normal teaching baseline.';
  $('#state-source').textContent = s ? `Source: ${s.where} [${s.source}]` : '';
  updateClinical(); announce();
}
$('#clinical-state').addEventListener('change', e => setState(e.target.value));
$('#clinical-reset').addEventListener('click', () => setState('normal'));
for (const k of ['cap', 'stress']) {
  $('#clinical-' + k).addEventListener('input', e => {
    cv.p = { ...cv.p, [k]: Number(e.target.value) }; cv.custom = true;
    const s = data?.states.find(x => x.id === cv.state);
    $('#state-summary').textContent = s ? `Custom settings: ${s.label} with the model adjusted by hand. The arrows still describe ${s.label} alone.` : 'Custom model settings.';
    updateClinical(); announce();
  });
}
let announceTimer = 0;
function announce() {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    if (!data) return;
    const m = view(cv.p);
    $('#cv-live').textContent = `Illustrative model: ${BLOODK.map(k => `${k} ${modelNumber(k, m[k])}, ${levelWords(k, m[k], 'typical range')}`).join('; ')}.`;
  }, 400);
}

/* ---------- Explore freely ---------- */
const ex = { preset: 'normal', drugs: new Set(), stress: 1, cap: 1, tumor: 0, pit: 1, stop: 'sudden' };
const DRUG_ORDER = ['glucocorticoid', 'mineralocorticoid', 'inhibitor'];
function exploreParams() {
  let p = { ...HM.NORMAL, stress: ex.stress, cap: ex.cap, tumor: ex.tumor, pit: ex.pit };
  for (const d of DRUG_ORDER) if (ex.drugs.has(d)) p = HM.DRUGS[d](p);
  return p;
}
function keyRow(items, y) {
  let x = 10, row = 0, out = '';
  for (const [icon, word] of items) {
    const w = 42 + textWidth(word, 'xs');
    if (x > 10 && x + w > 474) { x = 10; row++; }
    out += `<g transform="translate(${f(x)} ${y + row * 26})">${icon}${text(42, 6, word, 'xs', 'start')}</g>`;
    x += w + 22;
  }
  return { body: out, rows: row + 1 };
}
const STOP = { sudden: HM.stopping('sudden'), taper: HM.stopping('taper') };
const LOW_ZONE = 0.75;   // illustrative "too little steroid signal" line in the stopping chart
const minAfter = run => Math.min(...run.series.filter(s => s.t >= run.on).map(s => s.E));
const TOTAL = mix(P.ui.purple, P.ui.white, 0.42);
function stopChart(mode) {
  const run = STOP[mode], other = STOP[mode === 'sudden' ? 'taper' : 'sudden'], n = run.series.length;
  const L = 70, R = 474, T = 84, B = 286, yMax = 2.8, DOSE = 44, DH = 24;
  const X = t => L + t / (n - 1) * (R - 12 - L), Y = e => B - clamp(e / yMax, 0, 1) * (B - T), pts = (r, key) => r.series.map(d => [X(d.t), Y(d[key])]);
  // the dose, above the graph on the same time line: full while the drug is taken, then cut off or tapered away
  const off = X(run.on), end = mode === 'taper' ? X(run.on + run.taperLen) : off;
  let b = text(L, 26, mode === 'taper' ? 'drug dose, tapered' : 'drug dose, stopped suddenly', 'xs b purple', 'start');
  b += `<path d="M${L} ${DOSE + DH} V${DOSE} H${f(off)} L${f(end)} ${DOSE + DH} Z" fill="${mix(P.ui.purple, P.ui.white, 0.6)}" stroke="${P.ui.purple}" stroke-width="1.6" stroke-linejoin="round"/><path d="M${L} ${DOSE + DH} H${R - 12}" stroke="${P.ui.purple}" stroke-width="1.6"/>`;
  b += `<path d="M${f(off)} ${DOSE + DH} V${B}" stroke="${P.ui.ghost}" stroke-width="1.25" stroke-dasharray="3 3"/>`;
  b += `<g data-low-zone>${chartBand({ x0: L, x1: R - 12, y0: Y(LOW_ZONE), y1: B, col: P.ui.red })}</g>` + text(R - 14, B - 8, 'too little steroid signal', 'xs b red', 'end');
  b += `<path d="M${L} ${f(Y(1))} H${R - 12}" stroke="${P.ui.green}" stroke-width="1.6" stroke-dasharray="6 5"/>`;
  b += chartAxes({ x0: L, y0: B, x1: R, y1: T - 6, xLabel: 'time', cls: 'xs b', ticks: { y: [[2.6, 'more', Y(2.6)], [1, 'normal', Y(1)], [0, 'less', Y(0.1)]] } });
  b += chartCurve(pts(other, 'E'), { role: 'ghost' }) + `<path d="M${pts(run, 'E').map(q => `${f(q[0])} ${f(q[1])}`).join(' L')}" data-total-line fill="none" stroke="${TOTAL}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>`;
  // the body's own share runs inside the total, so once the drug is gone the two lie on one line
  b += `<path d="M${pts(run, 'own').map(q => `${f(q[0])} ${f(q[1])}`).join(' L')}" data-own-line fill="none" stroke="${P.ui.amber}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  const k = keyRow([[`<path d="M0 0 H34" stroke="${TOTAL}" stroke-width="9" stroke-linecap="round"/>`, 'total: drug + own cortisol'], [`<path d="M0 0 H34" stroke="${P.ui.amber}" stroke-width="3.5" stroke-linecap="round"/>`, 'own cortisol'], [`<path d="M0 0 H34" stroke="${P.ui.ghost}" stroke-width="3" stroke-dasharray="6 5"/>`, mode === 'sudden' ? 'if tapered' : 'if stopped suddenly']], 340);
  return { body: `<g data-stop="${mode}" data-min-sudden="${minAfter(STOP.sudden).toFixed(3)}" data-min-taper="${minAfter(STOP.taper).toFixed(3)}">${b}</g>` + k.body, h: 354 + 26 * (k.rows - 1) };
}
function updateStop() {
  const mode = ex.stop, dips = minAfter(STOP[mode]) < LOW_ZONE;
  const c = stopChart(mode);
  $('#stop-chart').innerHTML = svg(`Illustrative chart of the steroid signal over time, with no numbers. A purple dose strip above the graph shows when the drug is taken: the total signal sits high while the body’s own cortisol line lies near the floor. ${mode === 'sudden' ? 'When the drug stops all at once, the total drops straight into the shaded too-little zone and climbs back only slowly as the axis recovers.' : 'While the drug is tapered, the body’s own cortisol line climbs as the drug line falls, and the total stays above the shaded too-little zone.'}`, c.body, { h: c.h });
  $('#stop-results').textContent = mode === 'sudden'
    ? `Stopped suddenly (illustrative model): the drug had held ACTH low, so the cortex lost working capacity; ${dips ? 'the total steroid signal falls into the too-little zone' : 'the total steroid signal dips'} until the axis recovers.`
    : `Tapered (illustrative model): as the drug falls slowly, ACTH returns and the cortex recovers while some drug remains; ${dips ? 'the total still dips into the too-little zone' : 'the total stays out of the too-little zone'}.`;
}
function updateExplore() {
  for (const [id, words] of [['stress', stressWords], ['cap', capWords], ['tumor', tumorWords], ['pit', pitWords]]) { $('#' + id).value = ex[id]; $(`#${id}-label`).textContent = words(ex[id]); }
  const p = exploreParams(), cur = view(p);
  const names = { glucocorticoid: 'a glucocorticoid drug', mineralocorticoid: 'a mineralocorticoid drug', inhibitor: 'a synthesis inhibitor' };
  const drugs = DRUG_ORDER.filter(d => ex.drugs.has(d)).map(d => names[d]);
  const who = `${{ normal: 'a normal body', cushing: 'Cushing’s disease', addison: 'Addison’s disease', secondary: 'secondary adrenal insufficiency' }[ex.preset]}${drugs.length ? ` with ${drugs.join(', ')}` : ''}`;
  const marks = { tumor: ex.tumor > 0.05 ? 1 : 0, damage: clamp((1 - ex.cap) / 0.8, 0, 1), pitfail: ex.pit < 0.6 ? 1 : 0, block: ex.drugs.has('inhibitor') ? 1 : 0, drugG: ex.drugs.has('glucocorticoid') ? 1 : 0, drugM: ex.drugs.has('mineralocorticoid') ? 1 : 0, stress: ex.stress > 1.3 ? 1 : 0 };
  const label = `Illustrative model of ${who}, drawn over dashed marks for normal. ${bandWords(cur)} Compared with normal: ${describe(cur, NV)}.`;
  $('#explore-visual').innerHTML = svg(label, axis(cur, { ghost: NV, from: NV, marks }), { h: AXIS_H }) + readoutOf(cur, NV, 'Compared with normal');
  const sig = SIGNALS.map(k => `${LABEL[k]} ${SIGNAL_WORD[place(k, cur[k])]}`).join(' · ');
  const blood = BLOODK.map(k => `${LABEL[k]} ${levelWords(k, cur[k])}`).join(' · ');
  const [, infW] = trend(cur.inflam, NV.inflam, 'fiercer than normal', 'calmer than normal');
  const res = $('#model-results');
  res.textContent = `Illustrative model output for ${who}: ${sig} · ${blood} · inflammation ${infW === 'about the same' ? 'about normal' : infW}.`;
  Object.assign(res.dataset, { crh: cur.crh.toFixed(4), acth: cur.acth.toFixed(4), cortisol: cur.cortisol.toFixed(4), glucose: cur.glucose.toFixed(4), sodium: cur.sodium.toFixed(4), potassium: cur.potassium.toFixed(4) });
  updateStop();
}
$$('#preset input').forEach(r => r.addEventListener('change', () => {
  ex.preset = r.value; const d = HM.build(r.value); ex.cap = d.cap; ex.tumor = d.tumor; ex.stress = d.stress; ex.pit = d.pit; updateExplore();
}));
$$('#drugs input').forEach(c => c.addEventListener('change', () => { if (c.checked) ex.drugs.add(c.value); else ex.drugs.delete(c.value); updateExplore(); }));
for (const id of ['stress', 'cap', 'tumor', 'pit']) $('#' + id).addEventListener('input', e => { ex[id] = Number(e.target.value); updateExplore(); });
$$('#stop-mode input').forEach(r => r.addEventListener('change', () => { ex.stop = r.value; updateStop(); }));
$('#reset').addEventListener('click', () => {
  Object.assign(ex, { preset: 'normal', stress: 1, cap: 1, tumor: 0, pit: 1 }); ex.drugs.clear();
  $$('#drugs input').forEach(c => { c.checked = false; }); $('#preset input[value="normal"]').checked = true;
  updateExplore();
});

/* ---------- Reference data ---------- */
const clinicalControls = $$('#clinical select, #clinical input, #clinical button');
clinicalControls.forEach(el => { el.disabled = true; });
async function load() {
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error('Reference file unavailable');
    const loaded = await res.json();
    const byId = id => loaded.values?.find(v => v.id === id);
    const ok = BLOODK.every(id => { const v = byId(id); return v && hasRange(v) && v.low > 0; });
    if (!ok) throw new Error('Invalid reference data');
    data = loaded;
    // Each band is drawn relative to the model's normal, which sits at the middle of the quoted range.
    // Nothing else is converted into lab units.
    const mid = {};
    BANDS = {};
    for (const id of BLOODK) {
      const v = byId(id); mid[id] = (v.low + v.high) / 2; BANDS[id] = [v.low / mid[id], v.high / mid[id]];
      MID[id] = mid[id]; DEC[id] = (String(v.low).split('.')[1] || '').length;
    }
    $('#disclaimer').textContent = data.disclaimer;
    $('#baseline-note').textContent = 'How the bars work: the shaded band and its edge numbers are the quoted reference ranges. The teaching model works in levels relative to normal and puts its normal in the middle of each band; the large number in each row is that model level turned into the row’s unit. It is an illustrative teaching value, not a measurement, not a prediction for a patient and not from any source. For a disease or drug the sources give only a direction; how far the model moves is an illustrative choice.';
    for (const st of data.states) { const opt = document.createElement('option'); opt.value = st.id; opt.textContent = st.label; $('#clinical-state').append(opt); }
    for (const v of data.values) {
      const pos = n => barX(v.modelKey, n / mid[v.modelKey]);
      const row = document.createElement('div');
      row.className = 'value-row'; row.dataset.cv = v.id;
      const left = document.createElement('div');
      left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="compare"></div><div class="direction"></div>';
      left.querySelector('h3').textContent = `${v.label} (${v.unit})`;
      const right = document.createElement('div');
      const [lo, hi] = rangeEnds(v);
      const band = `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>`;
      const marker = '<line class="cmp-marker" x1="20" x2="20" y1="2" y2="44" visibility="hidden"/><line class="marker" x1="20" x2="20" y1="4" y2="42"/>';
      const narrow = pos(v.high) - pos(v.low) < 40;   // the two edge numbers stand outside a band too narrow to part them
      const edges = `<text x="${pos(v.low)}" y="58" text-anchor="${narrow ? 'end' : 'middle'}">${lo}</text><text x="${pos(v.high)}" y="58" text-anchor="${narrow ? 'start' : 'middle'}">${hi}</text>`;
      right.innerHTML = `<svg class="gauge" viewBox="0 0 400 62" role="img"><path class="track" d="M20 23 H380"/>${band}${marker}${edges}<text x="20" y="58" class="end">← lower</text><text x="380" y="58" text-anchor="end" class="end">higher →</text></svg><div class="key"></div>`;
      right.querySelector('svg').setAttribute('aria-label', `${v.label}: the source range ${rangeText(v)} ${v.unit} as a shaded band, a solid marker for where the illustrative model sits and, when a state is compared, a dashed marker for the normal model`);
      right.querySelector('.key').textContent = `Source range ${rangeText(v)} ${v.unit} (shaded) · blue line: illustrative teaching-model value`;
      const ev = document.createElement('div'); ev.className = 'evidence';
      const cite = document.createElement('div'); cite.className = 'citation';
      cite.textContent = `${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
      row.append(left, right, ev, cite);
      $('#value-rows').append(row);
    }
    for (const [id, citation] of Object.entries(data.sources)) {
      const li = document.createElement('li'); li.textContent = `[${id}] ${citation}`;
      $('#sources').append(li);
    }
    clinicalControls.forEach(el => { el.disabled = false; });
  } catch (err) {
    data = null; BANDS = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = 'The reference file did not load. Reload the page to try again; the lesson and Explore freely still work on an illustrative model.';
  }
  updateClinical();
  updateExplore();
}

lesson({ scenes, before: load, onTab: { clinical: updateClinical, explore: updateExplore } });
