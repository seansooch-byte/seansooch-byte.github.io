// An illustrative model of heart failure with a reduced ejection fraction and the neurohormonal spiral.
// A weak left ventricle lowers forward output; the body reads the shortfall and turns on a compensatory
// "failure drive" (sympathetic tone, the renin axis and antidiuretic hormone). That drive is emergent: it
// is solved to a standing balance from the gap between the body's demand and the heart's output, so it
// rises when output falls and eases when a drug restores output or unloads the heart. The drive helps a
// little at the cost of a faster rate, a higher afterload and more retained volume, which is why the same
// responses, kept on, make a failing heart worse. Every clinical anchor lives in clinical-values.json
// (modelBaseline); nothing in this file is a reference value.

export const DISEASE = { healthy: { C: 1 }, hfref: { C: 0.55 } };
export const DRUGS = ['acearb', 'arni', 'beta', 'mra', 'sglt2'];

// Each scenario is a disease state and a mix of drug classes at full strength (1). The Explore sliders
// scale the mix with `strength`.
export const SCENARIOS = {
  healthy: { disease: 'healthy' },
  hfref: { disease: 'hfref' },
  acearb: { disease: 'hfref', acearb: 1 },
  arni: { disease: 'hfref', arni: 1 },
  beta: { disease: 'hfref', beta: 1 },
  mra: { disease: 'hfref', mra: 1 },
  sglt2: { disease: 'hfref', sglt2: 1 },
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function anchorsFrom(cv) {
  const b = cv.modelBaseline;
  return { co: b.co, lvef: b.lvef, hr: b.hr, volume: b.volume, na: b.na, k: b.k };
}

// Forward cardiac output: the healthy resting output, scaled by contractility and the drive's acute
// inotropic help, divided by the afterload the drive raises (which arterial unloaders remove). Contractile
// help outweighs the afterload cost at the margin, so raising the drive raises output: a stable balance.
function forwardCO(a, C, D, { unload, ino, beta }) {
  return a.co * C * (1 + 0.30 * ino) * (1 + 0.60 * D * (1 - 0.25 * beta)) / (1 + 0.40 * D * (1 - unload));
}

// disease: 'healthy' | 'hfref'. sev 0..1 scales how weak an hfref ventricle is (1 = full). Drug knobs 0..1
// (acearb, arni, beta, mra, sglt2). strength scales the drug knobs.
export function solve(a, { disease = 'healthy', strength = 1, sev = 1, ...drugs } = {}) {
  if (!a) return { values: null, drive: 0, disease, co: 0, lvef: 0, hr: 0, volume: 0, na: 0, k: 0 };
  const C = disease === 'hfref' ? 1 + (DISEASE.hfref.C - 1) * clamp(sev, 0, 1) : 1;
  const g = k => clamp((drugs[k] || 0) * strength, 0, 1);
  const acearb = g('acearb'), arni = g('arni'), beta = g('beta'), mra = g('mra'), sglt2 = g('sglt2');
  const unload = clamp(0.80 * acearb + 1.00 * arni, 0, 1);              // arterial unloading
  const volDrug = clamp(0.45 * acearb + 0.55 * arni + 0.90 * mra + 0.80 * sglt2, 0, 1); // salt and water shed
  const ino = clamp(0.45 * beta + 0.15 * arni, 0, 1);                  // recovered contractility
  // Solve the failure drive to a standing balance: it aims to close the gap to the body's demand.
  let D = 0;
  const target = a.co;
  for (let i = 0; i < 120; i++) {
    const co = forwardCO(a, C, D, { unload, ino, beta });
    const Dn = clamp(1.7 * (target - co) / target, 0, 1.4);
    D = 0.5 * D + 0.5 * Dn;
  }
  const co = forwardCO(a, C, D, { unload, ino, beta });
  const lvef = clamp(a.lvef * C * (1 + 0.30 * ino) * (1 + 0.15 * D * (1 - 0.5 * beta)) / (1 + 0.30 * D * (1 - unload)), 10, 80);
  const hr = a.hr * (1 + 0.50 * D * (1 - 0.85 * beta));
  const volume = a.volume * (1 + 0.45 * D * (1 - volDrug));
  // Dilutional hyponatremia: antidiuretic hormone, part of the drive, holds free water. Only the drive
  // moves the sodium concentration; a drug that sheds salt and water together does not.
  const na = a.na - 11 * clamp(D * (1 - 0.5 * unload), 0, 1);
  // Potassium: aldosterone (part of the drive) sheds potassium; blockers of the axis spare it. Illustrative.
  const kSpar = clamp(0.5 * acearb + 0.6 * arni + 0.95 * mra, 0, 1);
  const k = clamp(a.k - 0.7 * D + 0.8 * kSpar, 2.8, 6.2);
  return {
    disease, drive: D, co, lvef, hr, volume, na, k,
    values: { co, lvef, hr, volume, na, k },
  };
}
