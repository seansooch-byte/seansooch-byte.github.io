// An illustrative model of one cell under stress. Damage builds while a stress lasts (strength x time);
// below the point of no return (half the scale) the injury is reversible, past it the cell dies. How it
// dies depends on the stress: low oxygen (coagulative necrosis, liquefactive in the brain), infection
// (liquefactive), free radicals beyond the cell's defenses, or a death signal (apoptosis). Every number
// here is a teaching choice, not a reference value; the ALT baseline comes from clinical-values.json.

export const THRESHOLD = 0.5;   // the point of no return, as a share of the damage scale
export const ATP_FLOOR = 0.2;   // ATP left with no oxygen at all (what glycolysis still makes)
export const ROS_BASE = 0.3;    // free radicals every working cell makes
export const DEFENSES = 0.6;    // what a healthy cell's peroxisomes and antioxidants can neutralize
export const ALT_RISE = 19;     // a fully spilled cell lifts the model's ALT to 1 + 19 = 20 times its baseline
// the highest ALT the model can reach, so a gauge can cover the model's whole range
export const altMax = anchors => anchors.alt * (1 + ALT_RISE);

export const STRESSES = {
  none:      { label: 'No stress',                         oxygen: false, death: null },
  ischemia:  { label: 'Low oxygen (heart, kidney, liver)', oxygen: true,  death: 'coagulative' },
  brain:     { label: 'Low oxygen in the brain',           oxygen: true,  death: 'liquefactive' },
  infection: { label: 'Bacterial infection',               oxygen: false, death: 'liquefactive' },
  radicals:  { label: 'Free radicals',                     oxygen: false, death: 'radical' },
  apoptosis: { label: 'Death signal (apoptosis)',          oxygen: false, death: 'apoptosis' },
};

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const span = (x, a, b) => clamp((x - a) / (b - a));
const pctW = x => `${Math.round(x * 100)}%`;

export const anchorsFrom = cv => ({ alt: cv.modelBaseline.alt });

// strength, time and defenses run 0..1; removed: the stress is taken away at the end of the time shown.
// anchors: from the data file (anchorsFrom), or null when it has not loaded: then there is no ALT reading.
export function solve({ stress = 'none', strength = 1, time = 0, defenses = DEFENSES, removed = false } = {}, anchors = null) {
  const S = STRESSES[stress] || STRESSES.none, active = stress !== 'none';
  const s = active ? clamp(strength) : 0, tau = clamp(time);
  const ros = ROS_BASE + (stress === 'radicals' ? (1 - ROS_BASE) * s : 0);
  const excess = Math.max(0, ros - clamp(defenses));
  const rate = stress === 'radicals' ? clamp(excess / 0.4) : s;
  let damage = rate * tau;
  const past = damage >= THRESHOLD;
  const recovered = removed && active && !past;
  // past the point of no return, taking the stress away no longer saves the cell: its death runs on
  if (removed && past) damage = 1;
  if (recovered) damage = 0;
  const live = active && !recovered;
  const oxygenLack = S.oxygen && live && !removed ? s : 0;
  const atpSupply = 1 - (1 - ATP_FLOOR) * oxygenLack;
  const apo = S.death === 'apoptosis' && live;
  const dying = apo || !live ? 0 : span(damage, 0.5, 0.8);
  const atp = apo ? 1 : atpSupply * (1 - dying);
  const swell = apo ? 1 : 1 + 0.4 * (1 - atpSupply) + 0.15 * dying;
  const membrane = 1 - dying;
  const leak = dying;
  const necrotic = live && (S.death === 'coagulative' || S.death === 'liquefactive');
  const out = {
    stress, death: live ? S.death : null, strength: s, time: tau, damage, past: damage >= THRESHOLD, recovered,
    atp, swell, membrane, leak,
    nucleusGone: necrotic ? dying : 0,
    outline: live && S.death === 'liquefactive' ? 1 - span(damage, 0.6, 1) : 1,
    inflammation: apo ? 0 : leak,
    ros: live ? ros : ROS_BASE, defenses: clamp(defenses), excess: live ? excess : Math.max(0, ROS_BASE - clamp(defenses)),
    caspase: apo ? span(damage, 0.1, 0.5) : 0,
    condense: apo ? span(damage, 0.3, 0.6) : 0,
    frag: apo ? span(damage, 0.5, 0.75) : 0,
    bleb: apo ? span(damage, 0.45, 0.75) : 0,
    split: apo ? span(damage, 0.7, 0.9) : 0,
    cleared: apo ? span(damage, 0.88, 1) : 0,
  };
  // serum ALT if this cell stood for liver cells: the spilled share lifts it from its baseline
  out.values = { alt: anchors && typeof anchors.alt === 'number' ? anchors.alt * (1 + ALT_RISE * leak) : null };
  // Past the point of no return a necrotic cell is dying: its membrane gives way over the next stretch of the
  // damage scale. It is called dead (necrosis) only once the membrane has fully broken, so the name and the
  // features always agree.
  const end = S.death === 'coagulative' ? 'coagulative necrosis' : S.death === 'liquefactive' ? 'liquefactive necrosis' : 'cell death from oxidative damage';
  out.dying = dying;
  out.verdict = !active ? 'healthy' : recovered ? 'recovered once the stress was removed'
    : !out.past ? (damage > 0 ? 'reversible injury' : 'not yet injured')
    : S.death === 'apoptosis' ? (out.cleared >= 1 ? 'apoptosis, pieces cleared' : 'apoptosis under way')
    : dying >= 1 ? end
    : `irreversible injury: dying, ${pctW(dying)} of the way to ${end}`;
  return out;
}
