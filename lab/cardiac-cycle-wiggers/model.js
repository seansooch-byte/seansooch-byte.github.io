// Lesson 40: The cardiac cycle in time. One beat of the left heart as a function of time: aortic,
// ventricular and atrial pressure, ventricular volume, and the moments the four valve events happen.
// An illustrative teaching model, not a simulation of a patient. Imported by app.js; no DOM.
//
// Expected behaviour:
//   - Every quantity with a unit (the normal beat's rate, volumes, pressures, phase lengths, and the sizes
//     of the curves' bumps and time constants) comes from clinical-values.json "modelBaseline", passed in
//     as `base`. This file holds only unitless shapes and how the parts depend on one another.
//   - The beat starts as the atrium squeezes, so it reads left to right: atrial contraction, isovolumic
//     contraction, ejection, isovolumic relaxation, then filling (fast, then slow) until the next beat.
//   - Systole is isovolumic contraction plus ejection; diastole is the rest. A faster rate shortens
//     systole a little and diastole a lot, so the slow part of filling goes first, then the fast part.
//   - Stroke volume is what fills in diastole (what goes in comes out). Preload scales the filling;
//     afterload raises aortic pressure and so the volume left at the end of ejection; losing atrial
//     contraction removes the last top-up.
//   - Valve events fall exactly where the pressures cross, and nowhere else: the mitral valve where
//     ventricle and atrium meet, the aortic valve where ventricle and aorta meet. While the aortic valve is
//     open the ventricle's pressure stays at or just above the aorta's; it drops below only as the valve shuts.
//   - The ventricle's peak equals the aorta's peak, the data file's systolic setting.

// The normal settings: the rate is the data file's (filled in when it loads); the rest are ratios to normal.
export const NORMAL = { hr: null, preload: 1, afterload: 1, atrial: 1 };

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// Outflow through ejection goes as u (1 - u)^4: zero as the valve opens (the pressures are equal), building
// to a peak a fifth of the way through, then tapering to zero as the valve shuts. ejected(u) is its running
// share of the stroke volume, from 0 at opening to 1 at closure.
const ejected = u => { const w = 1 - clamp(u, 0, 1); return 1 - 6 * w ** 5 + 5 * w ** 6; };

// Unitless shapes.
const K = {
  rateExp: 0.56,        // systole shortens as (normal rate / rate) to this power
  coExp: 0.35,          // how far mean aortic pressure follows output (damped: no reflexes in the model)
  notchAt: 0.55,        // aortic pressure at valve closure, as a share of the way from diastolic to systolic
  peakAt: 0.35,         // the aorta peaks this far through ejection
  lvLead: 0.3,          // the ventricle reaches the same peak a little earlier, so it leads the aorta
  atrialMaxShare: 0.35, // atrial contraction takes at most this share of a short diastole
};

// The normal beat, from the data file's illustrative settings.
function anchors(base) {
  const sv = base.edv - base.esv, pp = base.ps - base.pd;
  return { ...base, ...base.curve, sv, pp, map: base.pd + pp / 3, pn: base.pd + K.notchAt * pp, kick: base.kickShare * sv, target: base.edv - base.kickShare * sv, co: sv * base.hr / 1000 };
}

/** One steady beat. base: modelBaseline; s: { hr, preload, afterload, atrial (0 or 1) }. */
export function beat(base, s = NORMAL) {
  const A = anchors(base), set = { ...NORMAL, ...s };
  if (set.hr == null) set.hr = A.hr;
  const T = 60 / set.hr;
  const sys = A.systole * Math.pow(A.hr / set.hr, K.rateExp);
  const dia = T - sys;
  const pdia = v => A.edp * Math.exp(A.diaStiff * (v - A.edv));
  const tA0 = Math.min(A.atrialDur, K.atrialMaxShare * (60 / A.hr - A.systole - A.ivr));
  const tp0 = 60 / A.hr - A.systole - A.ivr - tA0;
  const fillShare = tp => (1 - Math.exp(-tp / A.tauFill)) / (1 - Math.exp(-tp0 / A.tauFill));
  let esv = A.esv, r = null;
  for (let i = 0; i < 60; i++) {
    const pnGuess = r ? r.pn : A.pn;
    const ivr = A.ivr * Math.sqrt(pnGuess / A.pn);
    const tA = Math.min(A.atrialDur, K.atrialMaxShare * (dia - ivr));
    const tp = Math.max(0.2 * A.ivr, dia - ivr - tA);
    const vp = esv + (A.target * set.preload - esv) * fillShare(tp);
    const kick = A.kick * set.preload * set.atrial * (tA / tA0);
    const edv = vp + kick, sv = edv - esv, co = sv * set.hr / 1000;
    const map = A.map * set.afterload * Math.pow(co / A.co, K.coExp);
    const pp = A.pp * (sv / A.sv) * set.afterload;
    const pd = map - pp / 3, ps = pd + pp, pn = pd + K.notchAt * pp;
    const edp = pdia(edv);
    const ivc = A.ivc * (pd - edp) / (A.pd - A.edp);
    r = { T, sys, dia, ivr, ivc, tA, tp, vp, kick, edv, esv, sv, co, map, pp, pd, ps, pn, edp };
    esv = lerp(esv, A.esv + A.esvSlope * (pn - A.pn), 0.5);
  }
  const ej = r.sys - r.ivc;
  const ev = { mc: r.tA, ao: r.tA + r.ivc, ac: r.tA + r.sys, mo: r.tA + r.sys + r.ivr };
  const pv = pdia(r.vp) + A.laGap + A.vWave * set.preload;   // atrial pressure when the mitral valve opens
  const p1 = r.pn + A.notchRise, t1 = ev.ac + A.notchRecover;
  const fillV = s_ => r.esv + (r.vp - r.esv) * (1 - Math.exp(-s_ / A.tauFill)) / (1 - Math.exp(-r.tp / A.tauFill));

  function vol(t) {
    if (t < ev.mc) return r.vp + r.kick * smooth(t / r.tA);
    if (t < ev.ao) return r.edv;
    if (t < ev.ac) return r.edv - r.sv * ejected((t - ev.ao) / ej);
    if (t < ev.mo) return r.esv;
    return fillV(t - ev.mo);
  }
  // aortic pressure: rises and falls with ejection, a notch as the valve shuts, then a slow fall
  const shape = u => u < K.peakAt ? Math.sin(Math.PI / 2 * u / K.peakAt) : 1 - (1 - K.notchAt) * Math.pow((u - K.peakAt) / (1 - K.peakAt), 1.5);
  function aorta(t) {
    if (t >= ev.ao && t < ev.ac) return r.pd + r.pp * shape((t - ev.ao) / ej);
    const s_ = t - ev.ac;
    if (s_ >= 0 && s_ < A.notchFall) return r.pn - A.notchDip * s_ / A.notchFall;
    if (s_ >= A.notchFall && s_ < A.notchRecover) return lerp(r.pn - A.notchDip, p1, smooth((s_ - A.notchFall) / (A.notchRecover - A.notchFall)));
    const tt = t < ev.ao ? t + r.T : t, w = (tt - t1) / (ev.ao + r.T - t1);
    return p1 * Math.pow(r.pd / p1, clamp(w, 0, 1));
  }
  function ventricle(t) {
    if (t < ev.mc) return pdia(vol(t));
    if (t < ev.ao) return lerp(r.edp, r.pd, smooth((t - ev.mc) / r.ivc));
    if (t < ev.ac) {
      const u = (t - ev.ao) / ej;
      // early: the ventricle rises to the same peak a little ahead of the aorta (it drives the flow);
      // later: it stays a small step above the aorta, the step closing to nothing as the valve shuts
      if (u < K.peakAt) return r.pd + r.pp * Math.sin(Math.PI / 2 * Math.min(1, u / K.lvLead));
      return aorta(t) + A.lateGap * Math.sin(Math.PI * (u - K.peakAt) / (1 - K.peakAt));
    }
    if (t < ev.mo) { const u = (t - ev.ac) / r.ivr; return pv + (r.pn - pv) * (Math.exp(-3 * u) - Math.exp(-3)) / (1 - Math.exp(-3)); }
    const s_ = t - ev.mo;
    return pdia(fillV(s_)) + (pv - pdia(r.esv)) * Math.exp(-s_ / A.lvFall);
  }
  function atrium(t) {
    const flat = pdia(r.vp) + A.laGap;
    if (t < ev.mc) { const u = t / r.tA; return lerp(flat, r.edp, u) + A.aWave * set.preload * set.atrial * Math.sin(Math.PI * u); }
    // the c wave starts gently, so the atrium never rises back above the squeezing ventricle
    if (t < ev.ao) return r.edp + A.cWave * Math.sin(Math.PI * (t - ev.mc) / r.ivc) ** 2;
    if (t < ev.mo) { const w = (t - ev.ao) / (ev.mo - ev.ao); return lerp(r.edp, pv, Math.pow(w, 1.8)) - A.xDescent * Math.sin(Math.PI * w) * (1 - w); }
    const s_ = t - ev.mo;
    return pdia(fillV(s_)) + A.laGap + (pv - pdia(r.esv) - A.laGap) * Math.exp(-s_ / A.laFall);
  }
  const at = t => ({ t, lv: ventricle(t), ao: aorta(t), la: atrium(t), v: vol(t) });
  // the peak of the ventricle's pressure, found on the curve itself
  let lvPeak = 0;
  for (let i = 0; i <= 400; i++) lvPeak = Math.max(lvPeak, ventricle(ev.ao + ej * i / 400));
  const firstThird = ejected(1 / 3);   // how much of the stroke volume leaves in the first third of ejection
  const values = {
    hr: set.hr, cycle: r.T, systoleShare: 100 * r.sys / r.T, edv: r.edv, esv: r.esv, sv: r.sv,
    lvsp: lvPeak, aosys: r.ps, aodia: r.pd, lvedp: r.edp, atrialShare: 100 * r.kick / r.sv,
  };
  // rapid filling: until the filling curve has slowed to a twentieth of its first pace (three time constants)
  const rapidEnd = Math.min(ev.mo + 3 * A.tauFill, r.T);
  return { set, ...r, ej, ev, rapidEnd, pv, at, values, firstThird };
}
