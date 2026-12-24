/* Read the chest film, recognition mode: five real, licence-cleared films (Edition 3, December 2026).
 * window.CXR_FILMS = [ {
 *   id, src, alt,
 *   finding         the answer to "spot the finding"; must be one of `options`
 *   prompt          the question. It never hints at the side or the sign.
 *   options         four choices, the answer in a mixed position
 *   teaching        one line, shown after the answer
 *   read            the full 8-step key. Study only, never scored (five films cannot be balanced over eight steps).
 *                   A step in `given` may carry free text; every other step uses an option of CXR_READS.
 *   evidence        as in cxr.js: { say, marks }, marks as fractions of THIS film's width and height
 *   pending         true = for study in Learn, never in a scored quiz. The key was read again in December 2026.
 *                   Stamped from signoff.json by src/signoff.py; do not edit by hand.
 *   signoff         id of the entry in signoff.json that holds the old key beside the new one
 *   credit, license, sourceUrl, changes
 * } ]
 *
 * Only public-domain, CC0, CC BY and CC BY-SA images belong here. Non-commercial and no-derivatives images do not.
 * The patient's right is on the viewer's left. "Left" and "right" always mean the patient's.
 */
(function () {
  'use strict';
  var A = window.CXR_READS.answers;
  function box(x0, y0, x1, y1, label) { return { shape: 'box', x: x0, y: y0, w: +(x1 - x0).toFixed(3), h: +(y1 - y0).toFixed(3), label: label || '' }; }
  function oval(x0, y0, x1, y1, label) { var b = box(x0, y0, x1, y1, label); b.shape = 'ellipse'; return b; }
  function line(x1, y1, x2, y2, label) { return { shape: 'line', x1: x1, y1: y1, x2: x2, y2: y2, label: label || '' }; }

  function span(x1, x2, y, label) { var l = line(x1, y, x2, y, label); l.ends = true; return l; }

  window.CXR_FILMS = [
    {
      id: 'normal', src: 'films/normal.jpg', pending: false,
      alt: 'Frontal chest radiograph of a young adult, marked Dx on the right side and Sin on the left.',
      finding: 'Normal film',
      prompt: 'A 21-year-old after a minor blow to the chest. What does the film show?',
      options: ['Right pneumothorax', 'Enlarged heart', 'Normal film', 'Left lower lobe consolidation'],
      teaching: 'Normal is a finding too. Say why: clear lungs, sharp angles, a central trachea, and a heart under half the width of the chest.',
      given: [],
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.clear, heart: A.heartN, diaphragm: A.sharp, lines: A.none,
        impression: 'Normal chest radiograph. Clear lungs, a normal heart and mediastinum, sharp costophrenic angles. No acute finding.'
      },
      evidence: {
        adequacy: { say: 'The spinous processes sit midway between the clavicles, and the lungs are well filled.', marks: [oval(0.46, 0.10, 0.57, 0.22, 'spinous processes')] },
        periphery: { say: 'Clavicles and ribs run unbroken, and the shoulder blades stay off the lungs.', marks: [] },
        airway: { say: 'The dark column of the trachea runs down the middle.', marks: [box(0.485, 0.06, 0.545, 0.27, 'trachea')] },
        lungs: { say: 'Markings reach the edges on both sides, and no zone is whiter than its partner.', marks: [] },
        heart: { say: 'The heart is about 47 percent of the width of the chest, and both borders are sharp.', marks: [span(0.345, 0.755, 0.735, 'heart'), span(0.075, 0.955, 0.775, 'chest')] },
        diaphragm: { say: 'Two smooth domes and two sharp angles.', marks: [] },
        lines: { say: 'No tube, line or device.', marks: [] }
      },
      credit: 'Mikael Häggström, MD', license: 'CC0 1.0 (public domain)', changes: 'Resized from 1929 x 2207 to 1223 x 1400 pixels.',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Normal_posteroanterior_(PA)_chest_radiograph_(X-ray).jpg'
    },
    {
      id: 'rml-pneumonia', src: 'films/rml-pneumonia.jpg', pending: true, signoff: 'film-rml-pneumonia',
      alt: 'Frontal chest radiograph with a white patch at the side of the right lower chest, above a sharp right dome.',
      finding: 'Right middle lobe consolidation',
      prompt: 'A 67-year-old man with a fever and a cough. What does the film show?',
      options: ['Left lower lobe consolidation', 'Right middle lobe consolidation', 'Right pleural effusion', 'Normal film'],
      teaching: 'The patch lies at the side, just above a right dome that stays sharp, so the lower lobe is not the one that is full. The right heart border still shows here: only the outer part of the middle lobe is white, and that part does not touch the heart.',
      given: ['heart'],
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.rml, heart: 'About half the width of the chest, so borderline. Both borders are sharp', diaphragm: A.sharp, lines: A.none,
        impression: 'Right middle lobe pneumonia. A white patch at the side of the right lower chest, with the right dome and the right heart border both still sharp. No effusion. The heart is borderline in size. Correlate clinically and treat.'
      },
      evidence: {
        adequacy: { say: 'Straight, with well filled lungs.', marks: [] },
        periphery: { say: 'Clavicles and ribs run unbroken, and the shoulder blades stay off the lungs.', marks: [] },
        airway: { say: 'The trachea runs down the middle.', marks: [] },
        lungs: { say: 'A white patch at the outer side of the right lower chest. The same place on the left is clear.', marks: [box(0.07, 0.51, 0.28, 0.69, 'consolidation')] },
        heart: { say: 'The right heart border is a clean line, with dark lung beside it. The heart is about half as wide as the chest.', marks: [line(0.34, 0.55, 0.34, 0.73, 'border kept')] },
        diaphragm: { say: 'The right dome is sharp all the way across. A full lower lobe would have wiped it out.', marks: [box(0.12, 0.70, 0.36, 0.78, 'right dome')] },
        lines: { say: 'No tube, line or device.', marks: [] }
      },
      credit: 'Mikael Häggström, MD', license: 'CC0 1.0 (public domain)', changes: 'Resized from 3027 x 2407 to 1760 x 1400 pixels.',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:X-ray_of_lobar_pneumonia.jpg'
    },
    {
      id: 'pneumothorax-left', src: 'films/pneumothorax-left.jpg', pending: true, signoff: 'film-pneumothorax-left',
      alt: 'Frontal chest radiograph. The left side is black and empty, the left lung is small, and the trachea and heart lie to the right of the spine. Heart monitor snaps overlie the chest.',
      finding: 'Left tension pneumothorax',
      prompt: 'Sudden breathlessness. What does the film show?',
      options: ['Left pneumothorax, no shift', 'Right tension pneumothorax', 'Left pleural effusion', 'Left tension pneumothorax'],
      teaching: 'The left side is black with no markings, and the trachea and heart have been pushed to the right. A pneumothorax with a push is a tension pneumothorax: treat it at once, before any more pictures.',
      given: ['adequacy', 'lines'],
      read: {
        adequacy: 'Straight. The view is not labelled', periphery: A.clearSc, airway: A.toR, lungs: A.ptxL, heart: A.shift, diaphragm: A.blunt, lines: 'No tubes or lines. The metal dots are heart monitor snaps',
        impression: 'Left tension pneumothorax. The left lung has collapsed toward the hilum, and the trachea and heart are pushed to the right, with a little fluid in the left angle. A clinical emergency: decompress at once.'
      },
      evidence: {
        adequacy: { say: 'The inner ends of the clavicles are level with the spine between them, so the shift is not caused by rotation.', marks: [] },
        periphery: { say: 'No break seen in the ribs or clavicles.', marks: [] },
        airway: { say: 'The trachea lies to the right of the spine. It has been pushed.', marks: [box(0.36, 0.10, 0.43, 0.24, 'trachea'), line(0.455, 0.06, 0.455, 0.30, 'spine')] },
        lungs: { say: 'The edge of the shrunken lung. Beyond it there is only black.', marks: [line(0.794, 0.388, 0.775, 0.50, 'edge of the lung'), line(0.775, 0.50, 0.758, 0.624), line(0.758, 0.624, 0.73, 0.738), line(0.73, 0.738, 0.69, 0.869), box(0.53, 0.06, 0.85, 0.38, 'no markings')] },
        heart: { say: 'Most of the heart lies to the right of the spine, away from the air.', marks: [box(0.23, 0.55, 0.60, 0.85, 'heart')] },
        diaphragm: { say: 'The left angle is filled in: a little fluid as well.', marks: [oval(0.89, 0.86, 0.99, 0.98, 'blunted')] },
        lines: { say: 'Round metal snaps from the heart monitor, on the skin.', marks: [oval(0.69, 0.285, 0.75, 0.355, 'snap'), oval(0.125, 0.375, 0.185, 0.445, 'snap')] }
      },
      credit: 'Ves Dimov, MD (Clinical Cases)', license: 'CC BY-SA 2.5', changes: 'Not changed.',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Pneumothorax_CXR.jpg'
    },
    {
      id: 'effusion-left', src: 'films/effusion-left.jpg', pending: true, signoff: 'film-effusion-left',
      alt: 'Frontal chest radiograph. The lower two thirds of the left side are evenly white, with an upper surface that climbs at the side.',
      finding: 'Large left pleural effusion',
      prompt: 'More breathless over several weeks. What does the film show?',
      options: ['Large left pleural effusion', 'Left lower lobe consolidation', 'Enlarged heart', 'Right pleural effusion'],
      teaching: 'Even white with a surface that climbs at the side is fluid. This much of it hides the left dome and the left heart border, and pushes the trachea and heart to the right.',
      given: ['adequacy'],
      read: {
        adequacy: 'Close to straight. The view is not labelled', periphery: A.clearSc, airway: A.toR, lungs: A.eff, heart: A.shift, diaphragm: A.blunt, lines: A.none,
        impression: 'Large left pleural effusion. The left dome, angle and heart border are hidden by an even white shadow whose surface climbs at the side, and the trachea and heart are pushed to the right. Drain it and send the fluid.'
      },
      evidence: {
        adequacy: { say: 'The spinous processes sit close to midway between the clavicles.', marks: [] },
        periphery: { say: 'No break seen in the ribs or clavicles.', marks: [] },
        airway: { say: 'The trachea lies to the right of the spinous processes. It has been pushed.', marks: [box(0.45, 0.01, 0.51, 0.18, 'trachea'), line(0.528, 0.01, 0.528, 0.20, 'spine')] },
        lungs: { say: 'The left side is evenly white from the base up, and its surface climbs at the side.', marks: [box(0.46, 0.40, 0.98, 0.98, 'fluid'), line(0.70, 0.42, 0.87, 0.30, 'surface')] },
        heart: { say: 'The right heart border reaches far into the right side; the left one is hidden by the fluid.', marks: [box(0.24, 0.55, 0.46, 0.76, 'heart, pushed right')] },
        diaphragm: { say: 'The left dome and angle cannot be seen at all.', marks: [box(0.55, 0.72, 0.98, 0.98, 'dome and angle hidden')] },
        lines: { say: 'No tube, line or device.', marks: [] }
      },
      credit: 'Ves Dimov, MD (Clinical Cases)', license: 'CC BY-SA 2.5', changes: 'Not changed.',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Left-sided_Pleural_Effusion.jpg'
    },
    {
      id: 'cardiomegaly', src: 'films/cardiomegaly.jpg', pending: false,
      alt: 'Frontal chest radiograph with a very wide heart, marked D on the right side.',
      finding: 'Enlarged heart',
      prompt: 'A film taken from behind (PA). What does it show?',
      options: ['Left pneumothorax', 'Normal film', 'Widened mediastinum', 'Enlarged heart'],
      teaching: 'Measure it: the heart at its widest against the chest at its widest. Over half on a PA film is enlarged. On an AP film the same measurement proves nothing.',
      given: [],
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.clear, heart: A.big, diaphragm: A.sharp, lines: A.none,
        impression: 'Enlarged heart, about 65 percent of the width of the chest on this PA film. Look for signs of heart failure and arrange an echocardiogram.'
      },
      evidence: {
        adequacy: { say: 'A PA film, straight, with well filled lungs.', marks: [] },
        periphery: { say: 'Clavicles and ribs run unbroken.', marks: [] },
        airway: { say: 'The trachea runs down the middle.', marks: [] },
        lungs: { say: 'No patch and no fluid on either side.', marks: [] },
        heart: { say: 'The heart is about 65 percent of the width of the chest.', marks: [span(0.31, 0.87, 0.66, 'heart'), span(0.09, 0.93, 0.74, 'chest')] },
        diaphragm: { say: 'Both angles are sharp.', marks: [] },
        lines: { say: 'No tube, line or device.', marks: [] }
      },
      credit: 'SCiardullo', license: 'CC BY-SA 3.0', changes: 'Resized from 1414 x 1771 to 1117 x 1400 pixels.',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Cardiomegalia.JPG'
    }
  ];
})();
