// Lesson 51: Cardiomyopathies. The teaching model shared by the pictures, Clinical values and Explore freely.
//
// One left ventricle, described by six settings, each a multiple of a healthy heart's (septum runs 0 to 1):
//   squeeze  how strongly the muscle contracts (contractility)
//   stiff    how stiff the relaxed wall is
//   size     how large the relaxed chamber is built (a dilated ventricle is larger at the same filling)
//   muscle   how much muscle the wall carries
//   septum   how far a thickened septum bulges into the outflow tract, from 0 (not at all) to 1
//   fill     the filling pressure: how hard the blood waiting in the left atrium pushes in (preload)
//
// Expected behaviour (checked by the sweeps the builder runs; a lesson has no test runner of its own):
//   - Filling: the ventricle fills until its stretched wall pushes back as hard as the blood pushing in. A stiffer
//     wall fills less at the same pressure; a higher pressure fills it more, with diminishing returns.
//   - Emptying (Frank-Starling): the squeeze pushes out a share of the blood above a small dead volume, so a fuller
//     ventricle pushes out more blood per beat, and a stronger squeeze pushes out more of what it holds.
//   - Outflow: with a thickened septum the outflow tract narrows, and it narrows more the smaller the chamber is,
//     because the septum and the front mitral leaflet come closer together, so less filling narrows it. What more
//     filling does is computed here too, but the lesson claims no direction for it and app.js withholds it (heldGap).
//     The pressure drop across the narrowing grows as the opening shrinks (as one over the opening squared).
//   - At the healthy settings every output is exactly 1 (or 0 for the drop), so the clinical anchors in
//     clinical-values.json (modelBaseline) set the healthy heart's numbers and nothing here carries a clinical unit.
export const HEALTHY = Object.freeze({ squeeze: 1, stiff: 1, size: 1, muscle: 1, septum: 0, fill: 1 });
export const KEYS = Object.keys(HEALTHY);

const DEAD = 0.1;         // the share of the healthy full volume that no squeeze can push out, scaled with size
const HALF = 1.5;         // how quickly filling saturates as pressure over stiffness rises
const CAP = 0.85;         // the most of its blood any squeeze can push out
const filling = x => x * (1 + HALF) / (HALF + x);   // 1 at x = 1, rising ever more slowly above it

/** The ventricle at a setting. eject: the share of the full healthy ventricle a healthy beat pushes out (from the
 *  anchors). Volumes are shares of the healthy full ventricle; pressures are multiples of healthy. */
export function solve(settings = {}, eject = 0.6) {
  const s = { ...HEALTHY, ...settings };
  const edv = s.size * (0.4 + 0.6 * filling(s.fill / s.stiff));
  const dead = DEAD * s.size;
  const sv = Math.min(s.squeeze * eject * Math.max(0, edv - dead) / (1 - DEAD), CAP * edv);
  const esv = edv - sv;
  // the outflow tract: open (1) unless the septum bulges; a small chamber brings the septum and the front mitral
  // leaflet together in the squeeze
  const gap = s.septum > 0 ? Math.min(1, Math.max(0.08, 1 - s.septum * (0.55 + 0.8 * (0.75 - edv)))) : 1;
  return { settings: s, edv, esv, sv, ef: sv / edv, gap, drop: 1 / (gap * gap) - 1 };
}

/** The same ventricle in clinical units, from the anchors (clinical-values.json modelBaseline). */
export function withUnits(m, base) {
  if (!base) return { ...m, values: null };
  const sv = m.sv * base.edv;
  return {
    ...m,
    values: {
      edv: m.edv * base.edv, esv: m.esv * base.edv, sv, lvef: m.ef * 100, co: sv * base.hr / 1000,
      heartWeight: base.heartWeight * (0.4 + 0.6 * m.settings.muscle),
      // shares of the healthy heart (healthy = 1, or 0 for the narrowing), with no clinical unit
      lvSize: m.edv,
      contractility: m.settings.squeeze,
      wall: wallAt(m.settings.muscle, m.edv),
      diastolic: 1 / m.settings.stiff,
      narrowing: 1 - m.gap,
    },
  };
}

/** The wall's thickness at the end of filling, as a multiple of healthy: the same muscle spread over a larger
 *  chamber is thinner, over a smaller one thicker (the pictures draw the wall the same way). */
export const wallAt = (muscle, vol) => muscle * vol ** -0.42;

/** The share of the full healthy ventricle a healthy beat pushes out, from the anchors. */
export const ejectFrom = base => (base.edv - base.esv) / base.edv;
