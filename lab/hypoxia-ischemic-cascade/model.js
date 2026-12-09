// An illustrative model of one cell in the minutes after its supply changes. Every level is a share of
// normal (0 to 1) and time is in minutes from the change. Blood brings oxygen and glucose; with oxygen the
// mitochondria make most of the ATP; with too little oxygen, glycolysis adds a little, for as long as flow
// brings glucose and carries its waste away. ATP runs the sodium-potassium pump and the calcium pumps. As
// ATP falls, sodium leaks in faster than it is pumped out (water follows, so the cell swells, and potassium
// leaks out), and calcium builds up inside. Calcium-driven damage builds. Oxygen coming back to a cell whose
// calcium is already high adds damage from oxygen radicals. Past damage 1, the point of no return, the
// cell no longer repairs, and its membrane fails over the next few minutes.
//
// Checked numbers (the captions, predictions and quiz quote them; re-run these if a constant changes):
//   - flow 0, never restored: the point of no return at minute 33.5.
//   - flow 0, restored at minute 28: the point of no return at minute 31.
//   - flow 0, restored at minute 10: no crossing within 60 minutes.
// Nothing in this file is a reference value: the Clinical values anchors live in clinical-values.json.

export const PARAMS = {
  dt: 0.01,        // minutes per step
  tauO: 0.8,       // how fast the cell's oxygen follows the supply
  glyco: 0.25,     // the most ATP glycolysis adds, as a share of normal
  tauG: 8,         // with no flow, glycolysis fades (glucose used up, waste builds) over minutes
  tauA: 3,         // how fast ATP follows production
  leak: 0.06,      // sodium leaking in, as the pump slows
  pump: 0.3,       // the pump's pull back toward normal, at full ATP
  caIn: 0.055,     // calcium build-up as ATP falls (extrusion fails, stores release it)
  caOut: 0.25,     // calcium removal, at full ATP
  harm: 0.1083,    // damage per minute at full calcium loading
  ros: 0.2225,     // damage per minute from oxygen radicals, at full calcium loading
  rosFrom: 0.6,    // calcium loading below which returning oxygen adds no harm in this model
  repair: 0.04,    // repair below the point of no return, at full ATP
  rupture: 6,      // minutes from the point of no return to a failed membrane
  swell: 0.4,      // extra cell volume at full sodium loading
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// flow, o2: shares of normal blood flow and of normal arterial oxygen from minute 0. reflowAt: the minute
// normal flow and oxygen return (null: never). Samples every `every` minutes; tPNR is the minute damage
// reaches the point of no return (null if not within `minutes`).
export function simulate({ flow = 1, o2 = 1, reflowAt = null, minutes = 60, every = 0.1 } = {}) {
  const K = PARAMS, dt = K.dt;
  let O = 1, G = 1, A = 1, s = 0, c = 0, D = 0, L = 0, low = 1, tPNR = null;
  const samples = [];
  const steps = Math.round(minutes / dt), per = Math.round(every / dt);
  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const back = reflowAt != null && t >= reflowAt;
    const f = back ? 1 : flow, ox = back ? 1 : o2;
    const gone = tPNR != null;
    const mem = gone ? clamp((t - tPNR) / K.rupture) : 0;
    // radicals: oxygen back above the lowest level it fell to, meeting a calcium-loaded cell
    const ros = K.ros * Math.max(0, O - low) * clamp((c - K.rosFrom) / (1 - K.rosFrom));
    if (i % per === 0) samples.push({ t: +t.toFixed(2), flow: f, o2: ox, O, G, A, s, c, D, L, ros, mem, vol: 1 + K.swell * s });
    // the cell's oxygen follows the supply: flow times arterial oxygen
    O += (f * ox - O) / K.tauO * dt;
    low = Math.min(low, O);
    // glycolysis needs glucose brought by flow; with no flow it fades
    G += (f * (1 - G) / 2 - (1 - f) * G / K.tauG) * dt;
    const Y = K.glyco * clamp(1 - O) * G;
    // damaged mitochondria make less ATP, and a cell with a failed membrane makes none
    const make = clamp(O + Y) * (1 - 0.7 * clamp(D)) * (1 - mem);
    A = clamp(A + (make - A) / K.tauA * dt);
    // lactate, glycolysis's waste: made in the cell, carried away by flow
    L += (2 * Y - 0.8 * f * L) * dt;
    s = clamp(s + (K.leak * (1 - s) * (1 - A) - K.pump * A * s) * dt);
    c = clamp(c + (K.caIn * (1 - c) * (1 - A) * (1 + s) - K.caOut * A * c) * dt);
    D += (K.harm * c * c + ros - (gone ? 0 : K.repair * A * D)) * dt;
    if (!gone && D >= 1) tPNR = +(t + dt).toFixed(2);
  }
  return { samples, tPNR, every };
}

// The state at a minute: the nearest sample.
export function at(run, minute) {
  return run.samples[clamp(Math.round(minute / run.every), 0, run.samples.length - 1)];
}

// The lesson's settings, shared by the pictures and both tabs.
export const SETTINGS = {
  normal: { flow: 1, o2: 1, reflowAt: null },
  ischemia: { flow: 0, o2: 1, reflowAt: null },
  hypoxia: { flow: 1, o2: 0.35, reflowAt: null },
  reperfusion: { flow: 0, o2: 1, reflowAt: 28 },
};
