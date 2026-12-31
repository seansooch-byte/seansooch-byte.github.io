// An illustrative model of how the heart's electrical vector becomes the waves of one beat.
//
// The heart's vector is one arrow in three dimensions: x toward the patient's left, y toward the feet,
// z toward the front of the chest. During one beat it is the sum of a few smooth bumps:
//   - the atria (the P wave): one small arrow, down and to the left unless the atria are set off from below;
//   - the ventricles (the QRS complex): the septum (small, to the right and forward), then the bulk of the
//     ventricles (large, along the mean axis and a little back), then the base (small, up and back);
//   - recovery (the T wave): one broad arrow, the same way as the QRS's mean.
// A lead is a unit direction; what it records is the vector's component along it (the dot product).
// The septal and basal arrows sit symmetrically about the mean axis and last equally long, so the
// average of the QRS arrows in the front of the body points exactly along the axis setting.
//
// Time runs over one window from 0 to 1. Durations are shares of the normal beat, so the pictures need
// no reference number; the Clinical values and Explore tabs turn them into seconds with the anchors in
// clinical-values.json (modelBaseline). Nothing in this file is a reference value.

// Frontal-plane leads: degrees from the patient's left, positive turning toward the feet (the usual wheel).
export const LIMB = { I: 0, II: 60, III: 120, aVR: -150, aVL: -30, aVF: 90 };
// Chest leads: degrees in the horizontal plane from the patient's left, positive turning toward the front.
export const CHEST = { V1: 120, V2: 95, V3: 75, V4: 60, V5: 30, V6: 0 };
export const LEAD_NAMES = [...Object.keys(LIMB), ...Object.keys(CHEST)];

const rad = d => d * Math.PI / 180;
// The chest electrodes sit closer to the heart than the limb leads, so they record larger waves: CHEST_GAIN.
const CHEST_GAIN = 1.5;
export function leadDir(name) {
  if (name in LIMB) { const a = rad(LIMB[name]); return [Math.cos(a), Math.sin(a), 0]; }
  const a = rad(CHEST[name]); return [CHEST_GAIN * Math.cos(a), 0, CHEST_GAIN * Math.sin(a)];
}
// A direction in the front of the body, at angle a, tipped toward the front by z, as a unit arrow.
function unit(a, z) { const v = [Math.cos(rad(a)), Math.sin(rad(a)), z], n = Math.hypot(...v); return v.map(c => c / n); }

// The normal beat's timing, as shares of the window.
export const TIMING = { pStart: 0.06, pDur: 0.14, pr: 0.26, qrs: 0.11, qt: 0.56, tDur: 0.26 };
// Sizes: the atria have thin walls, so their arrow is small; the bulk of the ventricles makes the largest.
const SIZE = { p: 0.16, septum: 0.24, main: 1, base: 0.24, t: 0.3 };

export const NORMAL = { axis: null, atria: 'top', spread: 1, pause: 1, recovery: 1 };
// The atrial arrow's direction when the atria are set off from below, near the AV node (an illustrative angle).
export const LOW_ATRIA = -75;

// settings: axis (degrees, the mean QRS direction), atria ('top' from the sinoatrial node, or 'low' from near
// the AV node), spread (speed of spread through the ventricles, 1 = normal), pause (PR interval, 1 = normal),
// recovery (QT interval, 1 = normal). Returns the beat's timing and a function giving the vector at time u.
export function beat(s) {
  const T = TIMING, axis = s.axis;
  const pr = T.pr * s.pause, qrs = T.qrs / s.spread, qt = T.qt * s.recovery, tDur = T.tDur * s.recovery;
  const p0 = T.pStart, q0 = p0 + pr, q1 = q0 + qrs, t1 = q0 + qt, t0 = t1 - tDur;
  // From the sinoatrial node the atrial arrow points down and to the left (along lead II); from near the AV node, up.
  const pAngle = s.pAngle ?? (s.atria === 'low' ? LOW_ATRIA : LIMB.II);
  const dirs = {
    p: unit(pAngle, 0),
    septum: unit(axis + 150, 0.5),
    main: unit(axis, -0.35),
    base: unit(axis - 150, -0.5),
    t: unit(axis, 0.15),
  };
  // A smooth bump over [a, b]; the T wave rises slowly and falls faster.
  const bump = (u, a, b) => u <= a || u >= b ? 0 : Math.sin(Math.PI * (u - a) / (b - a)) ** 2;
  const tBump = u => { if (u <= t0 || u >= t1) return 0; const k = (u - t0) / tDur, pk = 0.62; return k < pk ? Math.sin(Math.PI / 2 * k / pk) ** 2 : Math.cos(Math.PI / 2 * (k - pk) / (1 - pk)) ** 2; };
  const parts = u => {
    const k = (u - q0) / qrs;
    return {
      p: SIZE.p * bump(u, p0, p0 + T.pDur),
      septum: SIZE.septum * bump(k, 0, 0.32),
      main: SIZE.main * bump(k, 0.18, 0.82),
      base: SIZE.base * bump(k, 0.68, 1),
      t: SIZE.t * tBump(u),
    };
  };
  const vec = (u, only = null) => {
    const w = parts(u), v = [0, 0, 0];
    for (const [k, a] of Object.entries(w)) if (!only || only.includes(k)) for (let i = 0; i < 3; i++) v[i] += a * dirs[k][i];
    return v;
  };
  return { p0, pEnd: p0 + T.pDur, q0, q1, t0, t1, pr, qrs, qt, dirs, parts, vec, pAngle };
}
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// What a lead records at time u.
export const leadAt = (b, lead, u) => dot(b.vec(u), leadDir(lead));

// The mean QRS axis, from the average of the QRS arrows in the front of the body (degrees).
export function meanAxis(b) {
  let x = 0, y = 0;
  for (let i = 0; i <= 200; i++) { const v = b.vec(b.q0 + (b.q1 - b.q0) * i / 200, ['septum', 'main', 'base']); x += v[0]; y += v[1]; }
  return Math.atan2(y, x) * 180 / Math.PI;
}
// The QRS's net area in a lead (positive: mostly upward), as a share of the largest it could be.
export function netQRS(b, lead) {
  const d = leadDir(lead), n = 200;
  let s = 0, top = 0;
  for (let i = 0; i <= n; i++) { const u = b.q0 + (b.q1 - b.q0) * i / n; s += dot(b.vec(u, ['septum', 'main', 'base']), d); top += b.parts(u).main; }
  return s / top;
}

// The model's outputs in seconds and degrees, from the anchors in clinical-values.json.
export function measures(anchors, s) {
  const b = beat({ ...s, axis: s.axis ?? anchors.axis });
  return {
    beat: b,
    values: {
      pr: anchors.pr * b.pr / TIMING.pr,
      qrs: anchors.qrs * b.qrs / TIMING.qrs,
      qt: anchors.qt * b.qt / TIMING.qt,
      axis: meanAxis(b),
    },
  };
}
