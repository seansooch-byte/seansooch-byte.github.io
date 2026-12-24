// Lesson 47: which plaque a reader's settings make. Its shape, and the room it leaves, are the kit's (/lab/kit/plaque.js).
//
// Expected behaviour (tests: tools/lab-plaque-test.mjs): a bigger plaque leaves less room; a vulnerable one has a bigger
// core and a thinner cap and leaves the same room; a tear costs room; a statin shrinks the core and thickens the cap; an
// antiplatelet drug keeps the clot smaller. The amounts are illustrative; the directions are the cited ones.
export const TYPES = { stable: { core: 0.3, cap: 0.85 }, vulnerable: { core: 0.9, cap: 0.06 } };
/** A plaque from the settings a reader can choose. */
export function plaque({ type = 'stable', size = 0.6, drug = 'none', torn = false } = {}) {
  const { core, cap } = TYPES[type], statin = drug === 'statin';
  return {
    size: size * (statin ? 0.93 : 1), core: core * (statin ? 0.5 : 1), cap: statin ? cap + (1 - cap) * 0.45 : cap, ldl: statin ? 0.55 : 1,
    tear: torn ? 1 : 0, clot: torn ? (0.3 + 0.66 * core) * (drug === 'antiplatelet' ? 0.42 : 1) : 0,
  };
}
