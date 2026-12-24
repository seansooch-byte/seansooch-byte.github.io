/* Read This, Edition 3: the fourteen hearts (Claude Opus 5.6, December 2026). The only source of what the 12-lead draws.
 *
 * Each case is one vector in space, in millivolts, x to the patient's left, y to the feet, z to the back (Frank's axes).
 *   rate, pr, qrs, qt   beats a minute and ms. QT ends where the steepest tangent of T meets the baseline.
 *   axis                the frontal QRS axis the page must show (net QRS of I and aVF). The tests hold the loop to it.
 *   p                   { dur, ra, la }: the right atrium's peak vector, then the left's
 *   loop                the QRS: [fraction of its width, x, y, z] ... The engine starts it at zero and ends it on st.
 *   st                  the ST vector at the J point. In an infarct this is the injury current, and the whole territory follows from it.
 *   t                   the peak T vector; tpe = ms from the peak of T to its end; stHold = seconds of flat ST before T begins
 *   wall                the injured wall, for the arrow
 * vector.js projects these; nothing here is written lead by lead. Edit a value, then run node src/test-engine.mjs --new.
 */
(function () {
  'use strict';
  var P = { dur: 100, ra: [0.02, 0.085, -0.045], la: [0.07, 0.075, 0.03] };      // an ordinary sinus P: 1 to 1.5 mm in II, small in V1
  var NORMAL = [[0.14, -0.06, -0.04, -0.14], [0.30, 0.42, 0.17, -0.26], [0.46, 1.05, 0.73, 0.12], [0.62, 0.55, 0.42, 0.62], [0.80, -0.04, -0.01, 0.32]];

  window.ECG_VECTORS = {
    normal: { rate: 72, rhythm: 'sinus', pr: 160, qrs: 90, qt: 380, axis: 60, p: P, loop: NORMAL, st: [0, 0, 0], t: [0.30, 0.24, -0.16], tOpen: [0.02, 0, 0.02] },

    // The front wall: injury points forward and a little left. The R waves of V2 to V4 are gone.
    anterior: { rate: 95, rhythm: 'sinus', pr: 160, qrs: 90, qt: 340, axis: 30, wall: 'front', p: P,
      loop: [[0.16, 0.03, -0.02, 0.12], [0.32, 0.30, 0.12, 0.52], [0.48, 0.92, 0.47, 1.04], [0.64, 0.58, 0.36, 0.80], [0.82, 0.12, 0.07, 0.16]],
      st: [0.168, 0.02, -0.195], t: [0.13, 0.03, -0.16], stHold: 0.01, tpe: 95 },

    // The bottom wall: injury points to the feet and slightly right, so III is higher than II, and I and aVL go down.
    inferior: { rate: 52, rhythm: 'sinus', pr: 170, qrs: 90, qt: 400, axis: 75, wall: 'bottom', p: P,
      loop: [[0.14, 0.02, -0.10, -0.12], [0.30, 0.34, 0.11, -0.24], [0.46, 0.82, 0.85, 0.12], [0.62, 0.40, 0.56, 0.55], [0.80, -0.06, 0.14, 0.26]],
      st: [-0.09, 0.20, 0.03], t: [-0.02, 0.24, -0.02], stHold: 0.01 },

    // The left side wall.
    lateral: { rate: 80, rhythm: 'sinus', pr: 150, qrs: 90, qt: 370, axis: 25, wall: 'left side', p: P,
      loop: [[0.14, -0.11, 0.00, -0.13], [0.30, 0.39, -0.01, -0.32], [0.46, 1.10, 0.28, 0.11], [0.62, 0.56, 0.07, 0.65], [0.80, -0.04, -0.06, 0.32]],
      st: [0.17, -0.13, 0.03], t: [0.22, 0.04, 0.0], stHold: 0.02 },

    // The septum: injury points forward and right, at V1 and V2.
    septal: { rate: 88, rhythm: 'sinus', pr: 160, qrs: 90, qt: 350, axis: 45, wall: 'septum', p: P,
      loop: [[0.16, 0.05, 0.02, 0.12], [0.30, 0.45, 0.17, 0.10], [0.46, 1.05, 0.55, 0.26], [0.62, 0.55, 0.28, 0.66], [0.80, 0.02, -0.01, 0.26]],
      st: [-0.12, 0.0, -0.22], t: [0.05, 0.11, -0.15], stHold: 0.01, tpe: 90 },

    // The back wall, seen from the front as a mirror image: ST down, a tall broad R and an upright T in V1 to V3.
    posterior: { rate: 84, rhythm: 'sinus', pr: 160, qrs: 90, qt: 360, axis: 50, wall: 'back', p: P,
      loop: [[0.14, 0.00, -0.02, -0.22], [0.30, 0.30, 0.01, -0.62], [0.46, 0.85, 0.38, -0.72], [0.62, 0.40, 0.15, -0.52], [0.80, 0.02, -0.05, 0.10]],
      st: [0.02, 0.01, 0.18], t: [0.24, 0.16, -0.42], stHold: 0.06, tpe: 80 },

    // Right coronary, proximal: the bottom wall and the right ventricle in front of it. V1 rises more than V2.
    rv: { rate: 48, rhythm: 'sinus', pr: 180, qrs: 90, qt: 410, axis: 75, wall: 'bottom and right ventricle', p: P,
      loop: [[0.14, 0.02, -0.12, -0.13], [0.30, 0.34, 0.18, -0.25], [0.46, 0.85, 1.01, 0.13], [0.62, 0.40, 0.66, 0.58], [0.80, -0.09, 0.18, 0.27]],
      st: [-0.15, 0.20, -0.045], t: [-0.06, 0.22, -0.06], stHold: 0.01 },

    // Fibrillation, and a thick left ventricle pulling the loop left, up and back.
    'afib-lvh': { rate: 130, rhythm: 'afib', qrs: 90, qt: 290, axis: -45,
      loop: [[0.12, -0.05, 0.00, -0.17], [0.28, 0.76, -0.10, -0.19], [0.44, 1.63, -0.52, 0.47], [0.60, 1.14, -0.59, 1.38], [0.80, 0.11, -0.13, 0.57]],
      st: [-0.03, 0.01, -0.03], t: [0.06, 0.10, -0.20], tpe: 70, stHold: 0.02 },

    // Flutter at 300, every second wave conducted, and a thick right ventricle pulling the loop right and forward.
    'aflutter-rvh': { rate: 150, rhythm: 'aflutter', qrs: 90, qt: 270, axis: 120, flutter: { rate: 300, phase: 0.35, down: [0.02, -0.20, 0.0], up: [0, 0, -0.14] },
      loop: [[0.16, 0.08, -0.02, -0.20], [0.32, 0.22, 0.16, -0.60], [0.50, -0.42, 0.52, -0.92], [0.68, -0.82, 0.24, -0.40], [0.84, -0.30, 0.02, 0.08]],
      st: [0.0, 0.0, 0.04], t: [0.14, 0.16, 0.10], tpe: 65, stHold: 0.01 },

    // Ventricular tachycardia from low in the left ventricle: forward first, then up and to the right, slowly.
    vt: { rate: 180, rhythm: 'ventricular', qrs: 160, qt: 300, axis: -120, free: { rate: 82, dur: 100, ra: [0.02, 0.10, -0.07], la: [0.08, 0.08, 0.02] },
      loop: [[0.12, 0.04, -0.02, -0.10], [0.25, 0.12, -0.10, -0.34], [0.38, 0.12, -0.34, -0.86], [0.48, -0.52, -0.70, -1.20], [0.555, -0.82, -0.66, -0.90], [0.65, -1.46, -0.98, -0.62], [0.77, -1.14, -0.66, -0.28], [0.90, -0.42, -0.25, -0.08]],
      st: [0.04, 0.06, 0.05], t: [0.36, 0.48, 0.32], stHold: 0.0, tpe: 90, tBow: 0.8 },

    // The junction paces: an ordinary QRS with nothing before it.
    junctional: { rate: 45, rhythm: 'junctional', qrs: 90, qt: 430, axis: 60, loop: NORMAL, st: [0, 0, 0], t: [0.28, 0.22, -0.15], tOpen: [0.02, 0, 0.02] },

    // A slow AV node, and a tall peaked right-atrial P.
    'avblock1-rae': { rate: 75, rhythm: 'sinus', pr: 260, qrs: 90, qt: 380, axis: 60, p: { dur: 100, pow: 1.7, ra: [0.02, 0.27, -0.13], la: [0.07, 0.09, 0.03] }, loop: NORMAL, st: [0, 0, 0], t: [0.30, 0.24, -0.16], tOpen: [0.02, 0, 0.02] },

    // Left bundle branch block: the septum is crossed from right to left, then the left ventricle slowly, muscle to muscle. No septal q.
    lbbb: { rate: 78, rhythm: 'sinus', pr: 160, qrs: 150, qt: 380, axis: -15, p: P,
      loop: [[0.10, 0.06, 0.04, -0.07], [0.25, 0.60, 0.14, 0.42], [0.40, 1.24, 0.12, 1.12], [0.54, 1.15, 0.07, 1.36], [0.70, 1.36, -0.01, 0.98], [0.86, 0.56, -0.06, 0.28]],
      st: [-0.06, 0.0, -0.12], t: [-0.26, -0.03, -0.36], stHold: 0.0, tpe: 80 },

    // Repolarization is late and broad; everything before it is normal.
    longqt: { rate: 70, rhythm: 'sinus', pr: 160, qrs: 90, qt: 480, axis: -13, p: P,
      loop: [[0.14, -0.07, 0.05, -0.14], [0.30, 0.64, 0.13, -0.28], [0.46, 1.62, 0.00, 0.10], [0.62, 0.80, -0.16, 0.62], [0.80, -0.02, -0.06, 0.32]],
      st: [0, 0, 0], t: [0.34, 0.24, -0.20], tpe: 115, stHold: 0.09, tOpen: [0.02, 0, 0.02] }
  };
})();
