// An illustrative model of the heart inside its sac, over one breath. Extra fluid in the sac raises the
// pressure in it once the sac's spare room is used up; that pressure squeezes every chamber from outside,
// so each fills less and the four filling pressures rise toward the sac's own. Breathing in brings more
// blood back to the right ventricle: with a slack sac its free wall moves out, with a tight sac it can only
// take the room from the left ventricle, so the septum bows into it and the left side fills less on every
// breath in. The marker anchors (stroke volume, heart rate, the filling pressures, the arterial pressures,
// the sac's spare room) come from clinical-values.json; nothing in this file is a reference value.

// Shape constants of the teaching model (unitless, or shares of normal).
const K = {
  bend: 2.2,       // how sharply the sac's pressure climbs once its spare room is used up
  stretch: 5,      // a sac that filled slowly has had time to stretch: its spare room grows by this many times
  rvHalf: 2.0,     // sac pressure, as a share of the left side's filling pressure, that halves the right ventricle's filling
  lvHalf: 2.7,     // the same for the left ventricle, which holds a higher pressure inside
  tight: 1.0,      // sac pressure (share of the left side's filling pressure) at which half the right ventricle's breath-in gain must come from the septum
  rvGain: 0.18,    // extra right-ventricular filling at the top of a breath in, as a share of normal
  lvLoss: 0.03,    // the small fall in left-ventricular filling on a breath in with a slack sac (blood held in the lungs)
  share: 1.4,      // how much of the septum's move comes off the left ventricle's filling
  emptied: 0.42,   // the share of a normal filling left in the ventricle after it squeezes
  chest: 0.03,     // the fall in arterial pressure on a breath in from the chest's own pressure, as a share of systolic
  reflex: 0.5,     // how strongly heart rate climbs as stroke volume falls (the body's reflex)
  maxPressure: 3.2 // the sac's pressure stops climbing here (a share of the left side's filling pressure): the heart can barely fill
};

const clamp01 = x => Math.min(1, Math.max(0, x));

// Read the anchors from the data file's modelBaseline.
export function anchorsFrom(cv) {
  const b = cv.modelBaseline;
  return {
    sv: b.sv, hr: b.hr, sbp: b.sbp, dbp: b.dbp, ra: b.ra, rv: b.rv, la: b.la, lv: b.lv, room: b.room, alv: b.alv, alvDip: b.alvDip,
    fluidMax: b.controls.fluidMax, rest: b.sacRest,
  };
}

// The sac's pressure (in the units of the anchors) for an amount of extra fluid (the anchors' units) and a
// share of slow build-up (0 = it gathered fast, 1 = over weeks).
export function sacPressure(a, fluid, slow = 0) {
  const room = a.room * (1 + K.stretch * slow), top = K.maxPressure * a.lv;
  const p = a.lv * 0.13 * (Math.exp(K.bend * Math.max(0, fluid) / room) - 1);
  return a.rest + top * Math.tanh(p / top);
}

// How full a ventricle gets before it squeezes (1 = normal) for a sac pressure, and what it then ejects.
const fills = (p, half) => 1 / (1 + (p / half) ** 2);
const ejects = edv => (edv - K.emptied * edv ** 0.6) / (1 - K.emptied);
// A filling pressure pushed up by the sac's: about the sac's pressure once that is the higher, else its own.
const pushed = (own, sac) => (own ** 4 + Math.max(0, sac) ** 4) ** 0.25;

// fluid: extra fluid in the sac (anchor units); slow: 0 to 1; depth: how deep the breath is (1 = the
// lesson's breath); phase: where in the breath (0 = the pause after breathing out, 1 = top of the breath in).
export function solve(a, { fluid = 0, slow = 0, depth = 1, phase = 0 } = {}) {
  const sac = sacPressure(a, fluid, slow), over = Math.max(0, sac - a.rest);
  const rvFill = fills(over, K.rvHalf * a.lv), lvFill = fills(over, K.lvHalf * a.lv);
  const tight = over ** 2 / (over ** 2 + (K.tight * a.lv) ** 2);   // 0 with a slack sac, toward 1 with a tight one
  const at = ph => {
    const g = K.rvGain * depth * ph;                       // the right ventricle's breath-in gain
    const septum = tight * g;                              // the part of it that comes off the left ventricle
    const rv = rvFill + g, lv = Math.max(0.12, lvFill - K.lvLoss * depth * ph - K.share * septum);
    const svRel = ejects(lv);
    const pulse = a.sbp - a.dbp;
    const sbp = a.dbp * (0.7 + 0.3 * svRel) + pulse * svRel - K.chest * a.sbp * depth * ph;
    const dbp = a.dbp * (0.7 + 0.3 * svRel) - K.chest * a.dbp * depth * ph;
    return { rv, lv, rvOut: rvFill + g * (1 - tight), septum: septum / (K.rvGain || 1), svRel, sv: a.sv * svRel, sbp, dbp };
  };
  const out = at(0), inn = at(1), now = at(phase);
  const hr = a.hr * (1 + K.reflex * (1 - out.svRel));
  const svMean = (out.sv + inn.sv) / 2;
  return {
    sac, over, tight, rvFill, lvFill, out, inn, now, hr,
    pressures: { ra: pushed(a.ra, sac), rv: pushed(a.rv, sac), la: pushed(a.la, sac), lv: pushed(a.lv, sac), sac },
    fall: out.sbp - inn.sbp,
    values: {
      // alveolar air pressure dips only while air flows in: most partway through the breath in, back to the air
      // outside at its top and in the pause after breathing out, where no air flows (phase 0 is that pause)
      sv: now.sv, hr, co: hr * svMean / 1000, fluid: Math.max(0, fluid), alv: a.alv - a.alvDip * depth * 2 * Math.sqrt(clamp01(phase) * (1 - clamp01(phase))),
    },
  };
}

// The lesson's named settings, in shares of the sac's spare room (fluid) so they hold for any anchors.
export const SETTINGS = {
  normal:    { fluid: 0, slow: 0 },
  tamponade: { fluid: 1.3, slow: 0 },
  drained:   { fluid: 0.05, slow: 0 },
};
export const settingsFor = (a, name, extra = {}) => ({ ...SETTINGS[name], fluid: SETTINGS[name].fluid * a.room, ...extra });
