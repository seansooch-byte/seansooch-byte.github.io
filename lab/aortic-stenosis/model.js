// An illustrative model of one beat of the left heart pumping through a narrowed aortic valve. It is a
// teaching sketch, not a simulation: each effect the lesson teaches is one plain rule, so a reader can
// follow it. Every number with a clinical unit (pressures, volumes, speeds, seconds, the starting heart
// rate) comes from modelBaseline in clinical-values.json; the constants below are only ratios and shares.
//
// Settings (all 0 to 1 unless stated): sev, how narrowed the valve is; hyp, how far the wall has thickened;
// dil, how far the arteries have widened; fail, how far the muscle has weakened; af, atrial fibrillation
// (0 or 1, the atrium no longer squeezes); hr, heart rate in beats/min.
//
// The rules:
//   - The valve's opening shrinks with sev. The same blood leaving through a smaller opening must go faster
//     (jet speed = flow / opening), and the extra push the ventricle needs grows with the square of that
//     speed (the simplified Bernoulli rule), so the ventricle's peak pressure climbs above the aorta's.
//   - A thicker wall (hyp) shares the load, so wall stress (pressure x cavity size / wall thickness) falls
//     back toward normal; but the thick wall relaxes slowly and is stiff, so filling needs more pressure
//     and the atrial kick supplies a bigger share of it.
//   - The body holds blood pressure when it can: cardiac output rises to whatever the arteries' resistance
//     needs, up to a reserve. A healthy valve leaves a large reserve; a narrowed one almost none (a fixed
//     obstruction), so when the arteries widen, output cannot follow and pressure falls.
//   - The pulse pressure grows with the blood each beat ejects and shrinks as the narrowed valve slows
//     ejection; the upstroke takes longer to reach its peak.
export const K = {
  areaMin: 0.18,   // the valve's opening at the most severe setting, as a share of normal
  ejectSlow: 0.3,  // how much longer ejection lasts at the most severe setting
  thick: 0.45,     // extra wall thickness at full thickening, as a share of normal
  cavity: 0.08,    // how much narrower the cavity gets at full thickening
  kickGain: 0.75,  // how much bigger the atrial kick's share of filling gets at full thickening
  relaxSlow: 0.6,  // how much slower a fully thickened ventricle relaxes
  stiff: 1.5,      // how much higher the filling pressure gets at full thickening
  dilate: 0.3,     // how far full vasodilation lowers the arteries' resistance
  reserve: 1,      // how far a healthy heart can raise its output above rest
  ppDrop: 0.45,    // how far the narrowed valve itself shrinks the pulse pressure, at the most severe setting
  upSlow: 1.6,     // how much longer the pulse takes to reach its peak, at the most severe setting
  failSV: 0.45,    // how far a fully failing muscle lowers the blood ejected each beat
  failEdp: 1.5,    // how much higher a fully failing ventricle's filling pressure gets
  meanShare: 0.6,  // the mean pressure difference across the valve, as a share of its peak
  gradLate: 1.6,   // how late in ejection a severe pressure difference peaks (1 = mid-ejection)
  sysShort: 0.35,  // how strongly a faster rate shortens systole (diastole takes the rest of the cut)
  lvShare: 0.5,    // the share of the whole heart's weight the model gives to the left ventricle's wall
};

const c01 = x => Math.min(1, Math.max(0, +x || 0));
export const NORMAL = { sev: 0, hyp: 0, dil: 0, fail: 0, af: 0 };

// The valve's opening, as a share of normal.
export const areaOf = sev => 1 - (1 - K.areaMin) * c01(sev);

export function solve(B, settings = {}, peakOnly = false) {
  const sev = c01(settings.sev), hyp = c01(settings.hyp), dil = c01(settings.dil), fail = c01(settings.fail);
  const af = c01(settings.af), hr = settings.hr ?? B.hr;
  const area = areaOf(sev);
  // the wall and the cavity (ratios to normal)
  const thick = 1 + K.thick * hyp, cav = 1 - K.cavity * hyp;
  // filling: passive inflow slows as relaxation slows; the atrial kick tops it up, unless the atrium quivers
  const kick0 = B.kick / 100, kick = kick0 * (1 + K.kickGain * hyp);
  const tau = B.tauFill * (1 + K.relaxSlow * hyp);
  // a faster rate shortens systole a little and diastole a lot
  const short = (B.hr / hr) ** K.sysShort;
  const dia = Math.max(0.05, 60 / hr - B.systole * short), dia0 = 60 / B.hr - B.systole;
  const passive = Math.min(1.05, (1 - Math.exp(-dia / tau)) / (1 - Math.exp(-dia0 / tau)));
  const filling = (1 - kick) * passive + kick * (1 - af);
  // output: what the arteries need to hold pressure, up to the reserve the valve allows
  const svRest = B.sv * filling * (1 - K.failSV * fail);
  const coRest = hr * svRest / 1000, co0 = B.hr * B.sv / 1000;
  const map0 = B.pd + (B.ps - B.pd) / 3, r0 = map0 / co0, res = r0 * (1 - K.dilate * dil);
  const need = map0 / res;
  const reserve = K.reserve * ((area - K.areaMin) / (1 - K.areaMin)) ** 2;
  const co = Math.min(need, coRest * (1 + reserve));
  const sv = co * 1000 / hr;
  const map = co * res;
  // the pulse: bigger with more blood per beat, smaller and slower through a narrowed valve
  const pp = (B.ps - B.pd) * (sv / B.sv) * (1 - K.ppDrop * sev);
  const ps = map + pp * 2 / 3, pd = map - pp / 3;
  const eject = B.eject * (1 + K.ejectSlow * sev) * short;
  const upstroke = B.upstroke * (1 + K.upSlow * sev) * short;
  // the jet and the push across the valve
  const v = B.vNormal * (sv / B.sv) * (B.eject / eject) / area;
  const peakGrad = Math.max(0, B.bernoulli * (v * v - B.vNormal * B.vNormal));
  // the wall
  const shell = (r, t) => (r + t) ** 3 - r ** 3;
  const mass = shell(cav, B.rwt * thick) / shell(1, B.rwt);
  const edp = B.edp * (1 + K.stiff * hyp) * (1 + K.failEdp * fail);
  const kickShare = 100 * kick * (1 - af) / filling;
  const m = {
    settings: { sev, hyp, dil, fail, af, hr }, area, thick, cav, kick, tau, dia, filling, passive,
    reserve, need, coRest, co, sv, map, pp, ps, pd, eject, upstroke, v, peakGrad, meanGrad: K.meanShare * peakGrad,
    mass, edp, cpp: pd - edp, res: res / r0,
    values: { kick: kickShare, heartWeight: B.heartWeight * (1 + K.lvShare * (mass - 1)) },
  };
  // the ventricle's peak is read off the drawn curve itself, so the number and the picture always agree;
  // wall stress compares that peak (x cavity size / wall thickness) with a healthy heart's
  m.lvsp = curvePeak(B, m);
  if (!peakOnly) m.stress = (m.lvsp / normalPeak(B)) * cav / thick;
  return m;
}
const peaks = new WeakMap();
function normalPeak(B) {
  if (!peaks.has(B)) peaks.set(B, solve(B, { ...NORMAL, hr: B.hr }, true).lvsp);
  return peaks.get(B);
}
function curvePeak(B, m) {
  const e0 = B.ivc, n = 300;
  let top = -Infinity;
  for (let i = 0; i <= n; i++) top = Math.max(top, beatAt(B, m, e0 + m.eject * i / n).lv);
  return top;
}

// One beat, from the start of systole: aortic and ventricular pressure (mmHg) at time t (s).
export function beatAt(B, m, t) {
  const T = 60 / m.settings.hr, ivc = B.ivc, e0 = ivc, e1 = ivc + m.eject;
  const tp = Math.min(m.upstroke, m.eject * 0.8);
  const notch = B.notchDip * (1 - m.settings.sev);
  const pEnd = m.pd + (m.ps - m.pd) * 0.72;   // where the aortic pressure stands as the valve shuts
  // the aorta's slow fall through diastole, reaching its low point as the next ejection starts
  const fall = s => {
    const span_ = T - m.eject, k = Math.exp(-span_ / B.tauAorta);
    return m.pd + (pEnd - notch * 0.4 - m.pd) * (Math.exp(-s / B.tauAorta) - k) / (1 - k);
  };
  let ao;
  if (t < e0) ao = fall(t + T - e1);
  else if (t < e0 + tp) ao = m.pd + (m.ps - m.pd) * (1 - Math.cos(Math.PI * (t - e0) / tp)) / 2;
  else if (t < e1) ao = m.ps - (m.ps - pEnd) * (1 - Math.cos(Math.PI * (t - e0 - tp) / (m.eject - tp))) / 2;
  else {
    const s = t - e1, dip = notch * Math.exp(-((s - 0.02) ** 2) / 0.00015);
    ao = fall(s) - dip * (s < 0.02 ? s / 0.02 : 1);
  }
  // the ventricle
  let lv;
  const relax = B.ivr * (1 + 0.6 * m.settings.hyp);
  if (t < e0) lv = m.edp + (m.pd - m.edp) * (t / e0) ** 2;
  else if (t < e1) {
    const u = (t - e0) / m.eject, p = 1 + (K.gradLate - 1) * m.settings.sev;
    lv = ao + (m.peakGrad + B.pushGap) * Math.sin(Math.PI * u ** p);
  } else if (t < e1 + relax) {
    // the valve has shut: the ventricle's pressure drops away fast, below the aorta's from the first moment
    const k = (t - e1) / relax, top = pEnd - notch * 0.4 - 1;
    lv = top + (m.edp * 0.3 - top) * (1 - (1 - k) ** 2);
  } else {
    // filling: low pressure rising to the filling pressure, with the atrial squeeze at the end
    const s = (t - e1 - relax) / Math.max(0.01, T - e1 - relax);
    const a = (1 - m.settings.af) * B.atrialRise * (1 + K.stiff * m.settings.hyp) * Math.exp(-(((s - 0.93) / 0.05) ** 2));
    lv = m.edp * (0.3 + 0.55 * s) + a;
  }
  return { ao, lv };
}

// Blood taken in during diastole (0 = start of filling), as a share of a normal beat's filling, at time s (s).
export function fillAt(B, m, s) {
  const dia = m.dia, kick = m.kick, start = Math.max(0, dia - B.atrialDur);
  const tau = m.tau, norm = 1 - Math.exp(-(60 / B.hr - B.systole) / tau);
  const pas = (1 - kick) * Math.min(1.05, (1 - Math.exp(-Math.min(s, dia) / tau)) / norm);
  const k = (1 - m.settings.af) * kick * (s <= start ? 0 : (1 - Math.cos(Math.PI * Math.min(1, (s - start) / B.atrialDur))) / 2);
  return pas + k;
}
