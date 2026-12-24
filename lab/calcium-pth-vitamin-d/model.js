// Lesson 23: the small model behind Explore freely and Clinical values. For teaching: it gives directions, not lab results.
//
// Expected behaviour:
//   - solve({ diet, vitd, kidney, gland }) settles the loop and returns { ca, pth, po4, ctr, f }. ca is how far blood
//     calcium sits from its usual place (0; one third either way is still inside the healthy band; -1 to 1). PTH,
//     phosphate and calcitriol are multiples of their usual level (1). f holds the traffic on each road of the body map.
//   - diet 0 to 2 and vitd 0 to 2 are supplies (1 is usual); kidney 1 is healthy and 0.2 is nearly gone; gland is
//     'healthy', 'runs' (one gland ignores calcium) or 'gone' (the glands are missing).
//   - A healthy loop holds calcium close when little is eaten. Each disease moves the four readings the way its cited
//     chapter says it does (tools/lab-water-calcium-test.mjs checks them against clinical-values.json).
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const USUAL = { diet: 1, vitd: 1, kidney: 1, gland: 'healthy' };

export function solve(o = {}) {
  const { diet, vitd, kidney, gland } = { ...USUAL, ...o };
  let ca = 0, pth = 1, po4 = 1, ctr = 1, gut = 1, bone = 1, keep = 1, shed = 1;
  for (let i = 0; i < 400; i++) {
    // the glands: low calcium calls for PTH, and so do high phosphate and too little calcitriol
    const want = gland === 'gone' ? 0.06 : gland === 'runs' ? 2.5 : clamp(1 - 1.6 * ca + 0.35 * (po4 - 1) + 0.25 * (1 - ctr), 0.08, 3);
    // the kidney's switch: PTH turns it on, phosphate holds it back, and it needs vitamin D and working tissue
    const make = clamp((0.4 + 0.6 * pth - 0.3 * (po4 - 1)) * Math.min(1.25, 0.12 + 0.88 * vitd) * Math.pow(kidney, 0.9), 0.04, 2.4);
    // PTH draws on bone well only with calcitriol beside it
    gut = diet * (0.1 + 0.9 * ctr); bone = 0.4 + 0.6 * (1 + (pth - 1) * (pth > 1 ? Math.min(1, ctr) : 1)); keep = 1 + 0.35 * (pth - 1) * (0.4 + 0.6 * kidney); shed = kidney * (0.35 + 0.65 * pth);
    const caTo = clamp(1.05 * Math.tanh(1.2 * (gut - 1) + 0.7 * (bone - 1) + 0.3 * (keep - 1) - 0.4 * (po4 - 1)), -1, 1);
    const poTo = clamp(1 + 0.25 * (gut - 1) + 0.2 * (bone - 1) - 0.62 * (shed - 1), 0.3, 2.2);
    pth += 0.12 * (want - pth); ctr += 0.12 * (make - ctr); ca += 0.12 * (caTo - ca); po4 += 0.12 * (poTo - po4);
  }
  return { diet, vitd, kidney, gland, ca, pth, po4, ctr, f: { pthBlood: pth, pthBone: pth, pthKidney: pth, caBone: bone, caKidney: keep, caUrine: clamp(1.6 - 0.8 * keep + 0.5 * Math.max(0, ca), 0.1, 2.4), phUrine: shed, calcitriol: ctr, caGut: gut, diet } };
}
