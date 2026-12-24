// Lesson 44, step 13: where the fluid is as pressure climbs in the lungs. No DOM.
//
// Expected behaviour (tests: tools/lab-lungs-test.mjs):
//   - The two pressures come from clinical-values.json: `walls`, where fluid starts to leave the lung's vessels, and `sacs`,
//     above which it reaches the air sacs. Below `walls` there is none anywhere; below `sacs` the air sac is dry.
//   - The valve closes down at a steady pace (closed) and STAGES name the parts of the motion. A name appears when the model's
//     pressure gets there, never before.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FULL = 2.2;                    // mmHg above `sacs` at which the drawn air sac holds all it will: a drawing choice

/** pressure, walls, sacs in mmHg. Returns how much fluid is drawn in each place, 0 to 1. */
export const fluidAt = (pressure, walls, sacs) => ({ walls: clamp((pressure - walls) / (sacs - walls), 0, 1), sacs: clamp((pressure - sacs) / FULL, 0, 1) });

/** How far the valve has closed down at the moment t of the step, 0 to 1. */
export const closed = t => clamp((t - 0.08) / 0.78, 0, 1);
export const STAGES = [[0, 'healthy'], [0.1, 'pressure backs up'], [0.61, 'fluid leaves the vessels'], [0.78, 'fluid in the air sacs']];
