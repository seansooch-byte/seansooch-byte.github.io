// The teaching model for Lesson 39: one capillary, the tissue round it and the lymph vessel that drains it.
//
// Expected behaviour:
//   - pushAt(x) is the blood pressure a fraction x along the capillary: the cited 35 mmHg at the arteriole end,
//     25 at the middle, 18 at the venule end. A raised pressure adds more at the venule end than at the arteriole
//     end, because it backs up from the veins.
//   - The classic sum, push minus pull, is +10 at the start, 0 at the middle and -7 at the end (OpenStax 20.3).
//   - steady(settings) finds the amount of tissue fluid at which what leaks out equals what lymph drains.
//     Normal settings give 1 (the normal amount). Each of the five changes gives more than 1.
//   - Tissue is stiff at first: its pressure climbs to zero on a little extra fluid, then takes on much more fluid
//     for little extra pressure.
//   - A small rise in pressure is carried off by lymph with hardly any swelling; a large one is not.
//   - Everything except the cited anchors in clinical-values.json is an illustrative setting, never a patient value.
export const NORMAL = Object.freeze({ rise: 0, pull: 1, leak: 0, lymph: 1, protein: 0 });

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// anchors: { arteriole, middle, venule, plasma, tissue } in mmHg, from clinical-values.json.
export function makeModel(a) {
  // The curve through the three cited pressures.
  const c2 = 2 * (a.arteriole + a.venule - 2 * a.middle), c1 = a.venule - a.arteriole - c2;
  const pushAt = (x, s = NORMAL) => a.arteriole + c1 * x + c2 * x * x + s.rise * (0.3 + 0.7 * x);
  // How much of the plasma proteins' pull the wall keeps: all of it when the wall is tight, less as it leaks.
  const hold = s => 1 - 0.55 * s.leak;
  const pull = s => a.plasma * s.pull;
  // Pull from protein outside: a little is always there; more when it is left behind by blocked lymph, or leaks out.
  const outside = s => 1 + 9 * s.protein + 5 * (1 - s.lymph) + 3 * s.leak;
  const FULL = 1.1;    // the tissue fluid at which its pressure reaches zero
  const tissueAt = v => v <= FULL ? a.tissue * (FULL - v) / (FULL - 1) : 4 * (v - FULL);
  const mean = s => { let t = 0; for (let i = 0; i < 20; i++) t += pushAt((i + 0.5) / 20, s); return t / 20; };
  const kf = s => 1 + 0.5 * s.leak;
  const filtered = (v, s) => Math.max(0, kf(s) * (mean(s) - tissueAt(v) - hold(s) * pull(s) + outside(s)));
  const J0 = filtered(1, NORMAL);
  // Lymph carries the normal leak at the normal amount of fluid, and up to 2.2 times that when the tissue is full.
  const drained = (v, s) => J0 * s.lymph * (1 + 1.2 * clamp((v - 1) / (FULL - 1), 0, 1));
  const MAXV = 2.3;
  function steady(s = NORMAL) {
    let lo = 1, hi = MAXV;
    if (filtered(1, s) <= drained(1, s)) hi = 1;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (filtered(m, s) > drained(m, s)) lo = m; else hi = m; }
    const v = (lo + hi) / 2;
    return {
      settings: s, fluid: v, out: filtered(v, s) / J0, atOnce: filtered(1, s) / J0, lymph: drained(v, s) / J0, room: drained(FULL, s) / J0,
      arteriole: pushAt(0, s), middle: pushAt(0.5, s), venule: pushAt(1, s), plasma: pull(s), held: hold(s) * pull(s), outside: outside(s), tissue: tissueAt(v),
    };
  }
  return { pushAt, pull, hold, outside, tissueAt, steady, leak: (v, s) => filtered(v, s) / J0, drain: (v, s) => drained(v, s) / J0, FULL, MAXV };
}
