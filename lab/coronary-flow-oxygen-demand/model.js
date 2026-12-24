// The teaching model for Lesson 46: the left ventricle's own blood supply, beat by beat, against what its muscle needs.
//
// Expected behaviour:
//   - One beat starts as the ventricle begins to squeeze. Systole shortens as (normal rate / rate) to the power 0.56, the
//     rule Lessons 40 and 41 use, so a faster heart loses mostly diastole.
//   - Blood enters the coronary arteries when aortic pressure is higher than the squeeze of the muscle around their
//     branches. In systole the inner layers are shut and only a trickle reaches the outer one; flow is fastest just after
//     the muscle lets go, then falls away with aortic pressure.
//   - need(settings): oxygen the muscle uses, resting need = 1. It rises in step with the rate, and with wall tension
//     (pressure, and the size of the chamber) and the strength of the squeeze.
//   - reach(settings): the most oxygen the arteries could bring, in the same unit: several times the resting need in an
//     open artery, less with less time in diastole, less oxygen in the blood, or a narrowing. A narrowing does little
//     until it takes most of the width, then a great deal.
//   - The muscle runs short exactly when need is more than reach.
//   - The settings in clinical-values.json modelBaseline and the constants here are illustrative, never patient values.
//     base: { rate, systole (s), ps, pd (mmHg in the aorta), edv, esv (mL), reserve (times resting flow) }.
export const NORMAL = Object.freeze({ rate: null, fill: 1, grip: 1, load: 1, narrow: 0, oxygen: 1, widen: 0 });

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const LAYERS = [[1.12, 1 / 3], [1.0, 1 / 3], [0.8, 1 / 3]];   // inner, middle, outer: how much of the ventricle's pressure presses on each
const HALT = 14;                                              // mmHg left in the arteries when flow stops
const BLOCK = 0.003, WIDEN = 0.04, TONE = 0.25;               // a narrowing's resistance; how far a drug widens it; need that is not tension

export function makeModel(base) {
  const times = rate => { const T = 60 / rate, sys = base.systole * Math.pow(base.rate / rate, 0.56); return { T, sys, dia: T - sys, share: (T - sys) / T }; };
  const fillIn = s => ({ ...NORMAL, ...s, rate: s?.rate ?? base.rate });

  // Pressures at t seconds into a beat (mmHg). load scales what the ventricle pushes against.
  function pressures(t, s) {
    const { T, sys } = times(s.rate), ivc = 0.05, ivr = 0.075, ps = base.ps * s.load, pd = base.pd * s.load, pn = pd + 0.55 * (ps - pd), edp = 8 * s.fill;
    t = ((t % T) + T) % T;
    const u = clamp((t - ivc) / (sys - ivc), 0, 1), top = u < 0.4 ? pd + (ps - pd) * Math.sin(Math.PI / 2 * u / 0.4) : ps - (ps - pn) * Math.pow((u - 0.4) / 0.6, 1.5);
    const run = clamp((t - sys) / (T - sys), 0, 1), k = 1.1;
    const ao = t < ivc ? pd + (ivc - t) * 8 : t < sys ? top - 1.5 * Math.sin(Math.PI * u) : pd + (pn + 4 * Math.exp(-(((t - sys) / 0.05 - 1) ** 2)) - pd) * (Math.exp(-k * run) - Math.exp(-k)) / (1 - Math.exp(-k));
    const lv = t < ivc ? edp + (pd - edp) * smooth(t / ivc) : t < sys ? top : t < sys + ivr ? pn + (4 - pn) * smooth((t - sys) / ivr) : 4 + (edp - 4) * run;
    return { ao, lv };
  }
  // Flow into the left coronary artery at that moment, before scaling.
  const rawFlow = (t, s) => {
    const { ao, lv } = pressures(t, s), { T, sys } = times(s.rate), x = ((t % T) + T) % T, recoil = x > sys ? 1 + 0.28 * Math.exp(-(x - sys - 0.06) / 0.09) * smooth((x - sys) / 0.07) : 1;
    return LAYERS.reduce((q, [k, w]) => q + w * Math.max(0, ao - Math.max(HALT, k * lv)), 0) * recoil;
  };
  const mean = (fn, T, n = 120) => { let q = 0; for (let i = 0; i < n; i++) q += fn((i + 0.5) / n * T); return q / n; };
  const REST = fillIn({}), Q0 = mean(t => rawFlow(t, REST), 60 / base.rate);
  const flowAt = (t, s) => rawFlow(t, fillIn(s)) / Q0;      // 1 = the average over a resting beat

  const need = s0 => { const s = fillIn(s0), tension = s.load * Math.sqrt(s.fill); return s.rate / base.rate * (TONE + (1 - TONE) * tension * s.grip); };
  const width = s => 1 - s.narrow * (1 - WIDEN * s.widen);
  const D0 = times(base.rate).share;
  const reach = s0 => {
    const s = fillIn(s0), micro = 1 / base.reserve, block = BLOCK * (Math.pow(width(s), -4) - 1), driving = (base.pd * s.load - HALT) / (base.pd - HALT);
    return 1 / (micro + block) * times(s.rate).share / D0 * s.oxygen * (0.5 + 0.5 * driving);
  };
  // The heart's own volumes, for drawing it: mL in the ventricle at t.
  function volume(t, s0) {
    const s = fillIn(s0), { T, sys } = times(s.rate), edv = base.edv * s.fill, esv = clamp(base.esv * (1 - 0.55 * (s.grip - 1)) * (0.6 + 0.4 * s.load), 28, edv - 25), x = ((t % T) + T) % T, ivc = 0.05, ivr = 0.075;
    if (x < ivc) return edv;
    if (x < sys) return edv - (edv - esv) * (1 - Math.pow(1 - (x - ivc) / (sys - ivc), 2.2));
    if (x < sys + ivr) return esv;
    return esv + (edv - esv) * (1 - Math.exp(-3.2 * (x - sys - ivr) / (T - sys - ivr))) / (1 - Math.exp(-3.2));
  }
  function beat(s0) {
    const s = fillIn(s0), tm = times(s.rate), n = need(s), r = reach(s);
    return { ...tm, need: n, reach: r, most: r / s.oxygen, short: Math.max(0, n - r), beats: s.rate, diaPerMin: 60 * tm.share };
  }
  return { fillIn, times, pressures: (t, s) => pressures(t, fillIn(s)), flowAt, need, reach, volume, beat };
}
