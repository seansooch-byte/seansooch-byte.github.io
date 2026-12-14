// An illustrative model of what a stethoscope hears over one heartbeat. Two valve closings make the two
// heart sounds: S1 as the atrioventricular valves shut (the start of systole), S2 as the semilunar valves
// shut (its end). A murmur is turbulence, and the model makes turbulence two ways:
//   - forward flow through a valve that is open: it swirls once its speed (flow divided by the opening)
//     passes a threshold, so a narrowed valve or extra flow makes it murmur while that valve is open;
//   - a leak back through a valve that is shut: a narrow jet driven by the pressure difference across the
//     valve, so its loudness follows that pressure difference.
// Loudness is in model units, where the peak of S1 is 1. The beat's timing settings come from
// clinical-values.json (modelBaseline), next to the reference values they are compared with; nothing in
// this file is a reference value.

export const VALVES = {
  aortic: { name: 'aortic valve', side: 'left', open: 'systole' },
  pulmonary: { name: 'pulmonary valve', side: 'right', open: 'systole' },
  mitral: { name: 'mitral valve', side: 'left', open: 'diastole' },
  tricuspid: { name: 'tricuspid valve', side: 'right', open: 'diastole' },
};
// Where each murmur is loudest depends on the murmur, not only on its valve: [the listening spot of step 8
// nearest to it, the words for that spot]. Forward flow through the aortic valve is loudest at the aortic
// area, but a leak back through it is usually loudest low on the breastbone's left edge.
export const LOUDEST = {
  'aortic:fwd': ['aortic', 'the aortic area'],
  'aortic:leak': ['tricuspid', 'the lower left edge of the breastbone'],
  'pulmonary:fwd': ['pulmonary', 'the pulmonary area'],
  'pulmonary:leak': ['pulmonary', 'the pulmonary area'],
  'mitral:fwd': ['mitral', 'the mitral area (apex)'],
  'mitral:leak': ['mitral', 'the mitral area (apex)'],
  'tricuspid:fwd': ['tricuspid', 'the tricuspid area'],
  'tricuspid:leak': ['tricuspid', 'the tricuspid area'],
};

// Shape constants of the model (all dimensionless).
const K = {
  rateExp: 0.56,     // systole shortens as (normal rate / rate) to this power, as in Lesson 40's model
  ejA: 1, ejB: 1.6,  // the shape of forward flow in ejection: builds to a peak in its first half, then fades
  ejLate: 1.6,       // a narrowed valve slows ejection, so its jet peaks later: ejA rises by this times severity
  vT: 1.3,           // the speed (normal peak forward speed = 1) above which flow turns turbulent
  minOpen: 0.25,     // the smallest opening a valve narrows to, at the most severe stenosis
  gFwd: 0.85,        // loudness per unit of speed above the threshold
  gLeak: 0.8,        // loudness of a leak per unit of severity and driving pressure
  leakTau: 0.25,     // seconds: how quickly the push behind a leaky aortic or pulmonary valve dwindles
  fillTau: 0.07,     // seconds: how quickly early filling slows through a normal valve
  fillTauSlow: 0.35, // extra slowing at the most severe stenosis
  fillEarly: 0.95, fillKick: 0.75, // peak filling speeds: early filling, and the atrium's squeeze
  breathRight: 0.4,  // breathing in raises the right heart's filling by this share at full inspiration
  preExp: 0.9, aftExp: 0.35, // forward flow scales as preload^preExp and afterload^-aftExp (left side)
};

export function anchorsFrom(cv) {
  const b = cv.modelBaseline;
  return { hr: b.hr, systole: b.systole, ivc: b.ivc, ivr: b.ivr, atrialDur: b.atrialDur, s1Dur: b.s1Dur, s2Dur: b.s2Dur };
}

export const NORMAL = { hr: null, valve: 'aortic', lesion: 'none', severity: 0, flow: 1, preload: 1, afterload: 1, breath: 0 };

// The beat's phases at a heart rate (seconds).
export function timing(a, hr) {
  const T = 60 / hr, sys = a.systole * Math.pow(a.hr / hr, K.rateExp);
  const ivc = a.ivc, ivr = a.ivr, atrial = Math.min(a.atrialDur, 0.5 * (T - sys - ivr));
  return { T, sys, dia: T - sys, ivc, ivr, atrial, open: sys + ivr };
}

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
// How far a valve opens (1 = normal) at a stenosis severity: the pictures draw the model's own opening.
export const opening = sev => 1 - (1 - K.minOpen) * clamp(sev, 0, 1);
// Forward flow through ejection (x from 0 to 1), peak 1; a larger a puts the peak later.
const ejShape = (x, a = K.ejA) => {
  if (x <= 0 || x >= 1) return 0;
  const xm = a / (a + K.ejB);
  return Math.pow(x / xm, a) * Math.pow((1 - x) / (1 - xm), K.ejB);
};

// The pressure pushing back through a shut atrioventricular valve in systole (0..1, normal peak 1): it
// climbs steeply as the ventricle squeezes a sealed chamber, stays high through ejection and falls as the
// ventricle relaxes after S2.
function avPush(t, tm) {
  if (t < 0) return 0;
  if (t < tm.ivc) return 0.88 * Math.sin(Math.PI / 2 * t / tm.ivc);
  if (t <= tm.sys) return 0.88 + 0.12 * Math.sin(Math.PI * (t - tm.ivc) / (tm.sys - tm.ivc));
  if (t < tm.sys + tm.ivr) return 0.88 * (1 - (t - tm.sys) / tm.ivr);
  return 0;
}

// Each murmur source at time t (0 = S1), for settings s, keyed 'valve:fwd' (forward flow through the open
// valve) or 'valve:leak' (a leak back through the shut valve). Returns loudness in model units.
function contributions(t, s, tm) {
  const out = {};
  const fill = { left: s.preload, right: s.preload * (1 + K.breathRight * s.breath) };
  const sev = clamp(s.severity, 0, 1);
  for (const [v, info] of Object.entries(VALVES)) {
    const sick = s.valve === v && s.lesion !== 'none' && sev > 0;
    const narrow = sick && s.lesion === 'stenosis' ? opening(sev) : 1;
    const leak = sick && s.lesion === 'regurgitation' ? sev : 0;
    const push = info.side === 'left' ? s.afterload : 1;
    if (info.open === 'systole') {
      // forward flow while the valve is open (ejection)
      const x = (t - tm.ivc) / (tm.sys - tm.ivc);
      const a = K.ejA + (narrow < 1 ? K.ejLate * sev : 0);
      const q = s.flow * Math.pow(fill[info.side], K.preExp) * (info.side === 'left' ? Math.pow(s.afterload, -K.aftExp) : 1) * ejShape(x, a);
      out[`${v}:fwd`] = K.gFwd * Math.max(0, q / narrow - K.vT);
      // a leak back while it is shut (diastole): the push from the artery dwindles as diastole goes on
      out[`${v}:leak`] = leak && t >= tm.sys ? K.gLeak * leak * push * Math.exp(-(t - tm.sys) / K.leakTau) : 0;
    } else {
      // forward filling while the valve is open (after isovolumic relaxation), with the atrium's squeeze at the end
      let m = 0;
      if (t >= tm.open) {
        const tau = K.fillTau + K.fillTauSlow * (narrow < 1 ? sev : 0);
        const kickAt = tm.T - tm.atrial, kick = t > kickAt ? K.fillKick * Math.sin(Math.PI * (t - kickAt) / tm.atrial) : 0;
        const onset = 1 - Math.exp(-(t - tm.open) / 0.015);
        const q = fill[info.side] * (K.fillEarly * Math.exp(-(t - tm.open) / tau) * onset + kick);
        m = K.gFwd * Math.max(0, q / narrow - K.vT);
      }
      out[`${v}:fwd`] = m;
      // a leak back while it is shut (systole)
      out[`${v}:leak`] = leak ? K.gLeak * leak * push * fill[info.side] * avPush(t, tm) : 0;
    }
  }
  return out;
}

export const AUDIBLE = 0.04;  // model units: a murmur fainter than this is treated as silent

// The timing and shape of one source, from how it is made (and, for filling, from when it can be heard).
function describe(key, src) {
  const [valve, kind] = key.split(':'), opensIn = VALVES[valve].open;
  if (kind === 'leak') return opensIn === 'systole' ? ['diastolic', 'decrescendo'] : ['systolic', 'holosystolic'];
  if (opensIn === 'systole') return ['systolic', 'crescendo-decrescendo'];
  return ['diastolic', src.early && src.late ? 'mid-diastolic, rising again before S1' : src.early ? 'mid-diastolic' : 'late diastolic, just before S1'];
}

// One beat, sampled every dt seconds from t0 to t1 (seconds after S1). murmurs lists every source loud
// enough to hear, loudest first, each with its valve, timing, shape and peak; the trace (samples) is the
// loudest source at each moment.
export function solve(a, set, { t0 = 0, t1 = null, dt = 0.002 } = {}) {
  const s = { ...NORMAL, ...set, hr: set.hr ?? a.hr };
  const tm = timing(a, s.hr), end = t1 ?? tm.T;
  const samples = [], peaks = { aortic: 0, pulmonary: 0, mitral: 0, tricuspid: 0 }, src = {};
  const scan = (t, c) => {
    for (const k in c) {
      const v = k.split(':')[0], e = src[k] || (src[k] = { peak: 0, early: false, late: false });
      e.peak = Math.max(e.peak, c[k]); peaks[v] = Math.max(peaks[v], c[k]);
      if (c[k] >= AUDIBLE) { if (t > tm.T - tm.atrial) e.late = true; else e.early = true; }
    }
  };
  // the whole beat, finely, for the sources and their peaks
  for (let t = 0; t < tm.T; t += 0.002) scan(t, contributions(t, s, tm));
  for (let t = t0; t <= end + 1e-9; t += dt) {
    const tt = ((t % tm.T) + tm.T) % tm.T, c = contributions(tt, s, tm);
    let m = 0;
    for (const k in c) m = Math.max(m, c[k]);
    samples.push([t, m]);
  }
  const murmurs = Object.entries(src).filter(([, e]) => e.peak >= AUDIBLE).sort((p, q) => q[1].peak - p[1].peak)
    .map(([k, e]) => { const [timingWord, shape] = describe(k, e); return { valve: k.split(':')[0], kind: k.split(':')[1], timing: timingWord, shape, peak: e.peak }; });
  const top = murmurs[0] || null;
  return {
    settings: s, tm, samples, peaks, murmurs, peak: top ? top.peak : Math.max(0, ...Object.values(peaks)),
    valve: top ? top.valve : null, timing: top ? top.timing : null, shape: top ? top.shape : null,
    values: { hr: s.hr, cycle: tm.T, systoleShare: 100 * tm.sys / tm.T, s1Dur: a.s1Dur, s2Dur: a.s2Dur },
  };
}
