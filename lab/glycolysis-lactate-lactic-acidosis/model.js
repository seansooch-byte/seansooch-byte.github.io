// Lesson 35: the teaching model of glycolysis, lactate and the blood's acid. Pure functions, no DOM, shared by
// the pictures and both reference tabs.
//
// Expected behaviour:
//   - Glycolysis makes pyruvate at the rate the tissue needs (demand, 1 = rest). The mitochondria can take at most
//     CAP times the resting flow, scaled by oxygen delivery and by pyruvate dehydrogenase (each 0 to 1), and at
//     rest take nine tenths of it; the rest, and anything over their capacity, becomes lactate. A tenth always
//     does (red cells, which have no mitochondria, and a trickle from everything else).
//   - Blood lactate settles where clearance, which rises with the level, matches production: level = resting
//     level x (production / resting production) / clearance. Clearance is the liver's (1 = normal).
//   - Metformin multiplies production by MET_MADE and clearance by MET_CLEAR (the source names both effects,
//     not their sizes: these are illustrative).
//   - Each lactic acid releases one hydrogen ion and uses up one bicarbonate. pH comes from bicarbonate against a
//     fixed carbon dioxide, so the faster breathing that partly offsets an acidosis is left out.
//   - Baseline numbers (resting lactate, bicarbonate, carbon dioxide, the buffer constants, the lactate cap) come from
//     clinical-values.json's modelBaseline. Nothing here is a reference value.
export const CAP = 1.2;
export const RESTING_SHARE = 0.1;
export const MET_MADE = 1.3, MET_CLEAR = 0.7;

export const NORMAL = { demand: 1, oxygen: 1, pdh: 1, liver: 1, metformin: false };
// The lesson's states: what each changes. Metformin "when lactate cannot be cleared" sits on the poor liver.
export const PRESETS = {
  normal: { ...NORMAL },
  anaerobic: { ...NORMAL, demand: 1.8 },
  // the enzyme at under a third of its rate: the cited sources state no effect, so what follows is the model's
  pdh: { ...NORMAL, pdh: 0.3 },
  shock: { ...NORMAL, oxygen: 0.35 },
  liver: { ...NORMAL, liver: 0.3 },
  metformin: { ...NORMAL, liver: 0.3, metformin: true },
  // step 6's picture: oxygen nearly gone (not a clinical state)
  noOxygen: { ...NORMAL, oxygen: 0.2 },
};

export function acid(base, lactate) {
  const hco3 = Math.max(2, base.hco3 - (lactate - base.lactate));
  const pH = base.pK + Math.log10(hco3 / (base.solubility * base.pco2));
  return { hco3, pH };
}

// settings may hold fractional metformin (0 to 1) while a picture morphs into it.
export function solve(base, s) {
  const met = +s.metformin || 0;
  const G = s.demand;
  const cap = CAP * s.oxygen * s.pdh;
  const toMito = Math.min((1 - RESTING_SHARE) * G, cap);
  const toLac = G - toMito;
  const made = toLac * (1 + (MET_MADE - 1) * met);
  const k = s.liver * (1 + (MET_CLEAR - 1) * met);
  const raw = base.lactate * (made / RESTING_SHARE) / k;
  // base.lactateCap (from clinical-values.json's modelBaseline): past it the model stops meaning anything
  const top = base.lactateCap ?? Infinity, lactate = Math.min(raw, top);
  return { ...s, G, cap, toMito, toLac, made, k, lactate, capped: raw > top, lacShare: toLac / G, ...acid(base, lactate) };
}

export const lerpSettings = (a, b, t) => ({
  demand: a.demand + (b.demand - a.demand) * t,
  oxygen: a.oxygen + (b.oxygen - a.oxygen) * t,
  pdh: a.pdh + (b.pdh - a.pdh) * t,
  liver: a.liver + (b.liver - a.liver) * t,
  metformin: (+a.metformin) + ((+b.metformin) - (+a.metformin)) * t,
});
