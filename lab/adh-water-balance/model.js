// Lesson 22: the loop as a small teaching model, for Explore and the Clinical values picture.
//
// Expected behaviour (tools/lab-water-calcium-test.mjs):
//   - water runs from -100 (a lot lost) through 0 (a usual day) to 150 (more drunk than the kidneys can pass out).
//   - With a healthy loop, more water means less ADH, fewer channels, more and paler urine, and a sodium that stays
//     near its healthy band until the kidneys can pass no more.
//   - Each break changes one link: avpd (too little ADH), avpr (the cell does not answer), siadh (ADH will not switch off).
//   - Outputs are 0 to 1 except na, which is a place on the sodium line. They are for drawing: the page shows directions
//     and words, never these numbers.
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x)), lerp = (a, b, t) => a + (b - a) * t;
export const MODES = ['healthy', 'avpd', 'avpr', 'siadh'];

export function solve({ water = 0, mode = 'healthy' } = {}) {
  const w = clamp(water, -100, 150) / 100, wanted = clamp(0.5 - 0.46 * w, 0.04, 0.96);
  const adh = mode === 'avpd' ? 0.08 : mode === 'avpr' ? clamp(wanted + 0.3) : mode === 'siadh' ? 0.95 : wanted;
  const channels = mode === 'avpr' ? 0 : mode === 'siadh' ? 1 : adh;
  const volume = clamp(lerp(0.9, 0.22, channels) + (mode === 'healthy' ? 0 : 0.05 * w), 0.1, 1);
  const past = Math.max(0, w - 1);
  // how far sodium drifts: a working loop gives back most of the change, a broken one cannot
  const na = mode === 'healthy' ? 141 - (w > 0 ? 4 * Math.min(w, 1) + 16 * past : 8 * w)
    : mode === 'siadh' ? 129 - (w > 0 ? 7 * w : 9 * w)
    : 145.5 - (w > 0 ? 5 * w : 11 * w);
  return { water, mode, adh, channels, volume, conc: channels, na };
}
