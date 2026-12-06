// An illustrative model of a patch of tissue adapting to the demand on it. Nothing in this file is a
// reference value: the organ baselines come from clinical-values.json (modelBaseline).
//
// - demand runs from -1 (much less work, use or growth signal) to +1 (much more), 0 = normal.
// - A tissue whose cells cannot divide (heart and skeletal muscle) meets more demand with bigger cells:
//   hypertrophy. A tissue whose cells can divide (a gland, a lining) meets it with more cells: hyperplasia.
// - Less demand shrinks the cells of any tissue: atrophy. The cell count is kept.
// - In a lining, chronic irritation swaps the share of the patch it reaches for another adult cell type
//   (metaplasia), and persistent damage fills that share of the lining's thickness with atypical,
//   disordered cells (dysplasia).
// - Mass is cell size times cell number.

export const TISSUES = {
  heart:  { label: 'Heart muscle',     divides: false, lining: false },
  muscle: { label: 'Skeletal muscle',  divides: false, lining: false },
  gland:  { label: 'Thyroid gland',    divides: true,  lining: false },
  lining: { label: 'Squamous lining (esophagus, cervix)', divides: true, lining: true },
};

// How strongly each tissue answers: size gained per unit of demand (cells that cannot divide), cells gained
// per unit (cells that can), and size lost per unit of falling demand (any tissue).
export const GROW = 0.8, MULTIPLY = 1, SHRINK = 0.5;

// The settings each "What changes it" step plays (the step kinds of index.html).
export const LESSON = {
  hypertrophy: { tissue: 'heart', demand: 0.5 },
  hyperplasia: { tissue: 'gland', demand: 0.5 },
  atrophy:     { tissue: 'muscle', demand: -0.5 },
  metaplasia:  { tissue: 'lining', irritation: 0.75 },
  dysplasia:   { tissue: 'lining', damage: 0.6 },
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function solve({ tissue = 'heart', demand = 0, irritation = 0, damage = 0 } = {}) {
  const T = TISSUES[tissue] || TISSUES.heart, d = clamp(+demand || 0, -1, 1);
  let size = 1, count = 1;
  if (d < 0) size = 1 + SHRINK * d;
  else if (T.divides) count = 1 + MULTIPLY * d;
  else size = 1 + GROW * d;
  const replaced = T.lining ? clamp(+irritation || 0, 0, 1) : 0;
  const atypia = T.lining ? clamp(+damage || 0, 0, 1) : 0;
  const mass = size * count;
  const present = [];
  if (size > 1.0005) present.push('hypertrophy');
  if (count > 1.0005) present.push('hyperplasia');
  if (size < 0.9995) present.push('atrophy');
  if (replaced > 0.0005) present.push('metaplasia');
  if (atypia > 0.0005) present.push('dysplasia');
  return { tissue, demand: d, size, count, mass, replaced, atypia, present };
}

// The organ readings the Clinical values tab compares with its references. Only the organ that matches the
// chosen tissue moves; the others stay at their baselines. b: modelBaseline from clinical-values.json.
export function organs(m, b) {
  const heart = m.tissue === 'heart' ? m.mass : 1;
  const thyroid = m.tissue === 'gland' ? m.mass : 1;
  const r = m.tissue === 'muscle' ? m.mass : 1;
  const s = b.muscleShare / 100, body = 1 - s + s * r;
  return {
    heartF: b.heartF * heart,
    heartM: b.heartM * heart,
    thyroid: b.thyroid * thyroid,
    muscleShare: 100 * s * r / body,
  };
}
