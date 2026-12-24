// One beat of the left heart with a valve that leaks or will not open: the model the valve lessons share
// (43 mitral regurgitation, 44 mitral stenosis, 45 aortic regurgitation). No DOM; tested by tools/lab-leftbeat-test.mjs.
//
// It is a small physical model, solved step by step until one beat repeats the last. Blood runs from the lung veins
// through the left atrium, the mitral valve, the left ventricle and the aortic valve into the arteries, and only
// pressure moves it. So a tracing, a volume and a drawn valve always agree: they are read off the same beat.
//
// Expected behaviour:
//   - A valve passes blood the way an opening does: the pressure lost across it is 4 x (speed in m/s) squared, speed
//     being flow over opening. A valve that seals passes nothing backward; one with a leak passes blood backward
//     through that opening whenever the pressure behind it is higher.
//   - Each chamber is a stretchy bag whose muscle stiffens it as it squeezes. Relaxed, its pressure climbs slowly at
//     first and then steeply. A remodelled chamber (lvRemodel, laRemodel) holds more at the same pressure.
//   - The lungs send on what the right heart pumps; that falls a little as the pressure in the lung veins rises, and
//     rises when the arteries relax, because blood returns more easily, or when the body's veins tighten and send more back.
//   - The ventricle lets go when its squeeze has run its course, or as soon as the aortic valve has shut if a mitral leak
//     has emptied it early. So the mitral valve opens 60 to 100 ms after the second sound, with a leak as without one.
//   - Once the ventricle rests, the mitral leaflets hang in the blood between two level pressures. As early filling fades they
//     drift half closed, and the atrium's squeeze opens them again. Only a ventricle whose pressure passes the atrium's shuts them.
//   - Leak in the mitral valve: blood goes back all through systole, atrial pressure peaks late in systole (the v
//     wave), forward flow falls and the ventricle fills more. Narrow mitral valve: atrial pressure stays above
//     ventricular pressure through diastole. Leak in the aortic valve: aortic pressure falls faster between beats,
//     and with a remodelled ventricle a bigger stroke lifts its peak.
//   - Nothing here is a reference value. SETTINGS and BASE are illustrative; every number a page shows as a reference
//     comes from that lesson's clinical-values.json.

// What a lesson can change. hr: beats/min. mitralArea, aorticArea: the open valve, cm2. mitralLeak, aorticLeak: what is
// left open when the valve is shut, cm2. arteries: resistance to flow out of the arteries, x normal. veins: how
// tight the body's veins are, x normal: tighter ones send more blood back to the heart. atrial: 1, the atrium squeezes;
// 0, it quivers. lvRemodel, laRemodel: 0 as it was, 1 stretched over years. grip: strength of the ventricle's squeeze, x normal.
export const SETTINGS = { hr: 72, mitralArea: 5, mitralLeak: 0, aorticArea: 4, aorticLeak: 0, arteries: 1, veins: 1, atrial: 1, lvRemodel: 0, laRemodel: 0, grip: 1 };

// The rest of the model's illustrative numbers: mmHg, mL and seconds.
const BASE = {
  systole: 0.31, rateExp: 0.5,            // how long the ventricle takes to reach full squeeze at 72, and how that shortens with rate
  relax: 0.36,                            // relaxation, as a share of the squeeze: both valves are shut for about 80 ms
  ees: 2.45, v0: 8,                       // the squeezed ventricle: mmHg per mL above v0
  edA: 0.7, edB: 0.0215, edV0: 8,         // the relaxed ventricle: edA (e^(edB (v - edV0)) - 1)
  edGrow: 85, edSoft: 0.6,                // a remodelled ventricle: larger by so many mL, and its curve that much gentler
  eesSoft: 0.8,
  laA: 1.5, laB: 0.036, laV0: 8,          // the relaxed atrium, and how remodelling changes it
  laGrow: 45, laSoft: 0.55,
  laEes: 0.36, atrialDur: 0.12, atrialLead: 0.15,
  pvC: 7, pvR: 0.012,                     // the lung veins: a small reservoir, and the way from it into the atrium
  drive: 90, driveR: 0.98, ease: 0.4,     // what sends blood into the lungs, the resistance on its way, and how far tight
                                          // arteries hold that return back; tight veins (veins) push harder
  aoC: 2.4, aoR: 0.045, sysR: 1.03, back: 4, // the arteries: mL per mmHg, resistance at the root and downstream, pressure beyond
  inert: 0.00055, rub: 0.002, orifice: 0.0004, valveTau: 0.011, sealTau: 0.007,
  float: 0.5, floatTau: 0.04, push: 2,    // the resting mitral valve: how open it floats, how slowly it gets there, and the mmHg against it that shut it
};
const N_KEEP = 360;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

function solve(set) {
  const B = BASE, T = 60 / set.hr, ts = B.systole * Math.pow(72 / set.hr, B.rateExp), tr = ts * B.relax;
  const lvB = B.edB * (1 - (1 - B.edSoft) * set.lvRemodel), lvV0 = B.edV0 + B.edGrow * set.lvRemodel * 0.35;
  const laB = B.laB * (1 - (1 - B.laSoft) * set.laRemodel), laV0 = B.laV0 + B.laGrow * set.laRemodel * 0.5;
  const ees = B.ees * set.grip * (1 - (1 - B.eesSoft) * set.lvRemodel), v0 = B.v0 + B.edGrow * 0.3 * set.lvRemodel;
  const dt = 0.0005, n = Math.round(T / dt), h = T / n;
  // the ventricle's squeeze (0 to 1) through the beat, which starts as it begins. It lets go at ts, or as soon as the aortic
  // valve has shut: a leak empties the ventricle early, and there is nothing left to push out. The atrium's comes just before.
  const grip = t => (1 - Math.cos(Math.PI * Math.pow(t / ts, 0.8))) / 2, sq = (t, go) => t < go ? grip(t) : t < go + tr ? grip(go) * (1 + Math.cos(Math.PI * (t - go) / tr)) / 2 : 0;
  const a = new Float64Array(n), aFrom = T - Math.min(B.atrialLead, 0.3 * (T - ts - tr)), aDur = Math.min(B.atrialDur, (T - aFrom) * 0.95);
  for (let i = 0; i < n; i++) {
    const t = i * h;
    a[i] = t > aFrom && t < aFrom + aDur ? Math.sin(Math.PI * (t - aFrom) / aDur) ** 2 * set.atrial : 0;
  }
  const lvPas = v => B.edA * (Math.exp(lvB * (v - lvV0)) - 1), laPas = v => B.laA * (Math.exp(laB * (v - laV0)) - 1);
  const pLv = (v, k) => (1 - k) * lvPas(v) + k * ees * (v - v0), pLa = (v, k) => laPas(v) + k * B.laEes * Math.max(0, v - laV0);
  let la = 55 + 40 * set.laRemodel, lv = 118 + 60 * set.lvRemodel, ao = 100, pv = 9, qm = 0, qa = 0, om = 1, oa = 0, last = null;
  // one valve: flow q through it for a pressure difference d, its leaflets open by o
  const flow = (q, d, area) => area < 1e-4 ? 0 : (q + h / B.inert * d) / (1 + h / B.inert * (B.rub + B.orifice * Math.abs(q) / (area * area)));
  for (let beat = 0; beat < 60; beat++) {
    const keep = [], sums = { mf: 0, mb: 0, af: 0, ab: 0 };
    let go = ts;
    for (let i = 0; i < n; i++) {
      const e = sq(i * h, go), plv = pLv(lv, e), pla = pLa(la, a[i]);
      const pao = ao + B.aoR * Math.max(-80, qa), dm = pla - plv, da = plv - pao;
      // leaflets follow the pressure; what is open is the forward opening or, shut, whatever leak is left
      const drives = dm > 0 || qm > 1, rests = !drives && e < 1e-6, hang = rests ? B.float * clamp(1 + dm / B.push, 0, 1) : 0;
      om += h * ((drives ? 1 : hang) - om) / (dm > 0 ? B.valveTau : hang > 0 ? B.floatTau : B.sealTau);
      const was = oa;
      oa += h * ((da > 0 || qa > 1 ? 1 : 0) - oa) / (da > 0 ? B.valveTau : B.sealTau);
      if (was >= 0.5 && oa < 0.5 && i * h < go) go = i * h;
      qm = flow(qm, dm, qm > 0 || dm > 0 ? Math.max(set.mitralArea * smooth(0.25 + om), 0.02) : set.mitralLeak);
      qa = flow(qa, da, qa > 0 || da > 0 ? Math.max(set.aorticArea * smooth(0.25 + oa), 0.02) : set.aorticLeak);
      if (qm < 0 && set.mitralLeak <= 0) qm = 0;
      if (qa < 0 && set.aorticLeak <= 0) qa = 0;
      const qv = (pv - pla) / B.pvR, qIn = Math.max(0, (B.drive * set.veins - pv) / (B.driveR * (1 + B.ease * (set.arteries - 1)))), out = (ao - B.back) / (B.sysR * set.arteries);
      keep.push([plv, pla, pao, lv, la, qm, qa, om, oa, pv, e]);
      if (qm > 0) sums.mf += qm * h; else sums.mb -= qm * h;
      if (qa > 0) sums.af += qa * h; else sums.ab -= qa * h;
      la += h * (qv - qm); lv += h * (qm - qa); ao += h * (qa - out) / B.aoC; pv += h * (qIn - qv) / B.pvC;
    }
    const drift = last ? Math.max(Math.abs(last[0] - lv), Math.abs(last[1] - la), Math.abs(last[2] - ao), Math.abs(last[3] - pv)) : 1;
    last = [lv, la, ao, pv];
    if (drift < 0.02 || beat === 59) return { T, ts, tr, n, h, keep, sums, beats: beat + 1 };
  }
}

const CACHE = new Map();
const KEYS = Object.keys(SETTINGS);
const FIELDS = ['lv', 'la', 'ao', 'v', 'va', 'qm', 'qa', 'om', 'oa', 'pv', 'sq'];
/** One steady beat. s: any of SETTINGS. The beat starts as the ventricle begins to squeeze.
 *  Returns { set, T, at(t), ev, values }: at(t) gives the moment t seconds in (any t; the beat repeats) as pressures lv,
 *  la, ao and pv (lung veins) in mmHg, volumes v (ventricle) and va (atrium) in mL, flows qm and qa in mL/s
 *  (forward is positive), how open each valve is, om and oa, and how hard the ventricle squeezes, sq, 0 to 1. ev: when each valve shuts and opens (s). */
export function leftBeat(s = {}) {
  const set = { ...SETTINGS, ...s }, key = KEYS.map(k => (+set[k]).toFixed(4)).join();
  if (CACHE.has(key)) return CACHE.get(key);
  const r = solve(set), { T, n, h, keep } = r;
  // kept at an even spacing, so a page holds many beats cheaply
  const M = N_KEEP, tab = FIELDS.map(() => new Float64Array(M));
  for (let i = 0; i < M; i++) { const x = i / M * n, j = Math.floor(x), u = x - j, p = keep[j], q = keep[(j + 1) % n]; for (let k = 0; k < FIELDS.length; k++) tab[k][i] = p[k] + (q[k] - p[k]) * u; }
  const at = t => { const x = ((t / T) % 1 + 1) % 1 * M, i = Math.floor(x), u = x - i, j = (i + 1) % M, o = { t }; for (let k = 0; k < FIELDS.length; k++) o[FIELDS[k]] = tab[k][i] + (tab[k][j] - tab[k][i]) * u; return o; };
  // valve events, read off the leaflets: half shut or half open
  const cross = (col, up, from, to) => { for (let i = Math.max(1, Math.floor(from / h)); i < Math.min(n, to / h); i++) if (up ? keep[i - 1][col] < 0.5 && keep[i][col] >= 0.5 : keep[i - 1][col] >= 0.5 && keep[i][col] < 0.5) return i * h; return null; };
  const ao = cross(8, true, 0, T), ac = cross(8, false, ao ?? 0, T), mo = cross(7, true, 0.1, T), mc = keep[0][7] >= 0.5 ? cross(7, false, 0, T) : 0;
  const col = k => keep.map(p => p[k]), max = x => x.reduce((m, y) => Math.max(m, y), -1e9), min = x => x.reduce((m, y) => Math.min(m, y), 1e9), mean = x => x.reduce((m, y) => m + y, 0) / x.length;
  const V = col(3), P = col(2), L = col(1), edv = max(V), esv = min(V), sv = edv - esv;
  // the average push across the open mitral valve while blood crosses it, and across the time it is open
  const open = keep.filter(p => p[5] > 1), grad = open.length ? mean(open.map(p => Math.max(0, p[1] - p[0]))) : 0;
  const { mf, mb, af, ab } = r.sums, forward = af - ab;
  const values = {
    hr: set.hr, edv, esv, stroke: mb + af, forward, leakM: mb, leakA: ab, fracM: 100 * mb / (mb + af), fracA: 100 * ab / Math.max(1, af),
    ef: 100 * sv / edv, output: forward * set.hr / 1000, sys: max(P), dia: min(P), pp: max(P) - min(P), map: mean(P), lvPeak: max(col(0)),
    edp: keep[0][0], laMean: mean(L), laPeak: max(L), laMax: max(col(4)), lung: mean(col(9)), gradient: grad, fillTime: open.length * h, inM: mf,
    share: 0,
  };
  const beat = { set, T, at, ev: { mc, ao, ac, mo }, squeeze: r.ts, values, beats: r.beats };
  if (CACHE.size > 400) CACHE.clear();
  CACHE.set(key, beat);
  return beat;
}
/** Settings part of the way from a (e = 0) to b (e = 1). */
export const between = (a, b, e) => { const p = { ...SETTINGS, ...a }, q = { ...SETTINGS, ...b }; return Object.fromEntries(KEYS.map(k => [k, p[k] + (q[k] - p[k]) * e])); };
const mix2 = (p, q, u) => p == null || q == null ? (u < 0.5 ? p : q) : p + (q - p) * u;
function blend(p, q, u) {
  const T = mix2(p.T, q.T, u);
  return {
    set: between(p.set, q.set, u), T, squeeze: mix2(p.squeeze, q.squeeze, u),
    at: t => { const a = p.at(t / T * p.T), b = q.at(t / T * q.T), o = { t }; for (const k of FIELDS) o[k] = a[k] + (b[k] - a[k]) * u; return o; },
    ev: Object.fromEntries(Object.keys(p.ev).map(k => [k, mix2(p.ev[k], q.ev[k], u)])),
    values: Object.fromEntries(Object.keys(p.values).map(k => [k, mix2(p.values[k], q.values[k], u)])),
  };
}
/** The same way, for a mitral valve that closes down: one over its opening changes evenly, so the pressure behind it
 *  climbs evenly too. Evenly closing down leaves almost all of the climb to the last moment. */
export const closing = (a, b, e) => { const p = { ...SETTINGS, ...a }, q = { ...SETTINGS, ...b }; return { ...between(a, b, e), mitralArea: 1 / (1 / p.mitralArea + (1 / q.mitralArea - 1 / p.mitralArea) * e) }; };
/** The beats on the way from settings a to settings b: sweep(a, b)(e) is the beat at e, 0 to 1. A few beats
 *  along the way are solved once and the ones between them are blended, so a picture can move on every frame. */
export function sweep(a, b, n = 6, way = between) {
  const nodes = [], node = i => nodes[i] || (nodes[i] = leftBeat(way(a, b, i / n)));
  return e => { const x = clamp(e, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i; return u < 1e-6 ? node(i) : u > 1 - 1e-6 ? node(i + 1) : blend(node(i), node(i + 1), u); };
}
/** Beats of different lengths, one after another, as one run: for a rhythm that has lost its regularity. Each beat is
 *  the steady beat for its own length, joined to the next over a few hundredths of a second. T is the whole run. */
export function chain(beats) {
  const ends = []; let T = 0;
  for (const b of beats) ends.push(T += b.T);
  const one = (t, k) => { const i = (k + beats.length) % beats.length; return beats[i].at(clamp(t - (i ? ends[i - 1] : 0), 0, beats[i].T - 1e-6)); };
  return {
    T, set: beats[0].set, ev: {}, starts: beats.map((b, i) => ends[i] - b.T),
    at: t => {
      t = ((t % T) + T) % T;
      const k = ends.findIndex(x => t < x), from = k ? ends[k - 1] : 0, u = (t - from) / 0.05, a = one(t, k);
      if (u >= 1) return a;
      const p = beats[(k + beats.length - 1) % beats.length].at(-1e-6), o = { t };
      for (const n of FIELDS) o[n] = n === 'la' || n === 'pv' || n === 'va' ? p[n] + (a[n] - p[n]) * smooth(u) : a[n];
      return o;
    },
  };
}
