// An illustrative model of how hard a left ventricle is to fill. It asks one question: what pressure must the
// left atrium and the lung veins hold to fill the ventricle to its normal end-of-filling volume?
//   - The relaxed ventricle's pressure rises with its volume along a filling curve. A stiff ventricle's curve is
//     steeper, so the same volume needs more pressure.
//   - The atrium's squeeze (the atrial kick) adds the last share of the volume, so the pressure the atrium holds
//     while the ventricle fills on its own only has to reach the curve at the volume before the kick.
//   - Filling on its own slows as it goes; a stiff ventricle that relaxes slowly fills more slowly, so a shorter
//     filling time (a faster rate) leaves it short unless the pressure behind it rises.
//   - The settled state gives the filling pressure it takes to fill the ventricle to its normal volume. The lesson
//     reaches it through an illustrative, conditional assumption: later, the body holds on to fluid until the
//     ventricle fills again. The model computes only the pressure, not the fluid or blood volume, and does not
//     claim that every stiff heart gains fluid. At the first moment of a change
//     (fixPla) the pressure has not moved yet, so the ventricle simply fills less. A drug that sheds some salt and
//     water takes away part of the extra pressure (above a healthy heart's), and the ventricle then fills a little less.
// The squeeze is unchanged throughout: the ventricle always ejects the same share of what it holds, so its
// ejection fraction stays put and its stroke volume follows its filling. Every clinical-unit number comes from
// modelBaseline in clinical-values.json; the shape constants below have no units.

export const SHAPE = {
  bNormal: 2,     // how sharply a healthy ventricle's filling curve bends upward
  bStiff: 1.6,    // the same for a stiff ventricle, whose curve starts steep
};
// The share of the extra filling pressure (above a healthy heart's) each drug takes away, by shedding salt and water.
export const RELIEF = { none: 0, sglt2: 0.25, mra: 0.2 };
RELIEF.both = 1 - (1 - RELIEF.sglt2) * (1 - RELIEF.mra);

export const NORMAL = { stiff: 0, atrial: 1, hr: null, drug: 'none' };

// The squeeze's length shortens a little with rate (its length at the baseline rate is B.systole); diastole
// takes the rest of the beat, so it shortens much more.
export const systoleAt = (B, hr) => B.systole * (0.84 + 0.16 * B.hr / hr);
export const fillTime = (B, hr) => 60 / hr - systoleAt(B, hr);
// How quickly the ventricle fills on its own (seconds): a stiff one relaxes and fills more slowly.
export const tauOf = (B, stiff) => B.tauNormal + (B.tauStiff - B.tauNormal) * stiff;
const share = (B, hr, stiff) => 1 - Math.exp(-fillTime(B, hr) / tauOf(B, stiff));

// The two filling curves, as pressure (mmHg) against volume (a share of the normal end-of-filling volume).
function curves(B) {
  const kN = B.kick / 100, kS = B.kickStiff / 100;
  const aN = B.pla / (Math.exp(SHAPE.bNormal * (1 - kN)) - 1);
  const aS = B.plaStiff * share(B, B.hr, 1) / (Math.exp(SHAPE.bStiff * (1 - kS)) - 1);
  const pN = x => aN * (Math.exp(SHAPE.bNormal * x) - 1), pS = x => aS * (Math.exp(SHAPE.bStiff * x) - 1);
  return { pN, pS, at: (x, stiff) => (1 - stiff) * pN(x) + stiff * pS(x) };
}
export const pressureAt = (B, x, stiff) => curves(B).at(x, stiff);

// The volume at which the curve reaches pressure p (the curve only rises, so halve the interval).
export function volumeAt(B, p, stiff) {
  const c = curves(B);
  let lo = 0, hi = 1.6;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (c.at(mid, stiff) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** settings: { stiff 0..1, atrial 1 (the atrium squeezes) to 0 (it does not), hr (beats/min; null = baseline),
 *  drug: none | sglt2 | mra | both, relief and mra (optional: the drug's share of relief and how far a mineralocorticoid
 *  receptor antagonist acts, 0..1, overriding drug, for morphs), fixPla (optional: hold the filling pressure here) }. */
export function solve(B, settings = {}) {
  const s = { ...NORMAL, ...settings };
  const hr = s.hr ?? B.hr, stiff = Math.min(1, Math.max(0, s.stiff)), atrial = Math.min(1, Math.max(0, +s.atrial));
  const kick = atrial * (B.kick + (B.kickStiff - B.kick) * stiff) / 100;
  const f = share(B, hr, stiff), c = curves(B);
  // settled: the pressure that fills it, on its own, to the volume before the kick
  const plaU = c.at(1 - kick, stiff) / f;
  const relief = s.relief ?? (RELIEF[s.drug] || 0);
  // fixPla: hold the filling pressure where it was, as at the first moment of a change; the ventricle then fills
  // to wherever that pressure takes it
  const fixed = typeof s.fixPla === 'number';
  const pla = fixed ? s.fixPla : plaU - relief * Math.max(0, plaU - B.pla);
  const before = !fixed && relief === 0 ? 1 - kick : volumeAt(B, pla * f, stiff);
  const full = before + kick;                        // end-of-filling volume, share of normal
  // the squeeze empties the same share of whatever the ventricle holds, so the ejection fraction stays put
  const edv = full * B.edv, sv = edv * (1 - B.esv / B.edv);
  // a mineralocorticoid receptor antagonist also holds potassium in (mra: how far it acts, 0..1)
  const mra = Math.min(1, Math.max(0, s.mra ?? (s.drug === 'mra' || s.drug === 'both' ? 1 : 0)));
  return {
    settings: { ...s, hr, stiff },
    full, before, kickShare: kick, fillShare: f,
    fillTime: fillTime(B, hr), fillTime0: fillTime(B, B.hr),
    flood: Math.min(1, Math.max(0, (pla - B.floodAt) / B.floodSpan)),
    edv, sv,
    values: {
      pla, edp: c.at(full, stiff), lvef: 100 * sv / edv, kick: full > 0 ? 100 * kick / full : 0, hr,
      k: B.k + B.kMra * mra,
      // the thickened wall's extra muscle adds to the heart's weight (illustrative)
      heartWeight: B.heartWeight * (1 + B.heartGain * stiff),
    },
  };
}
