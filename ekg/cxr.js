/* Read the chest film: data layer, the source of truth for the drill (Edition 3, December 2026).
 * window.CXR_READS = { algorithm (8 steps), teaching, cases (18), asked(case), printed(case, step), answers }
 *
 * case.render is what the film engine draws. It must not improvise: every finding on the film is a value here.
 * case.read is the key. Where a step is in case.given the text may be free; where it is asked it is one of the options.
 *                "A|B" lists answers that are all true of this film. Every option that is true has to be in the key: check-data.mjs works out
 *                from `render` which ones are, and test-films.mjs measures the domes, angles and borders on the film itself.
 * case.given     steps printed already read in quiz mode and not scored, so that "always normal" does not pay.
 *                All eight steps are still walked through in study mode, always in the same order.
 * case.evidence[step] = { say, marks }. Marks are fractions of the film's width and height, from the top left:
 *                { shape:'box'|'ellipse', x, y, w, h, label }  or  { shape:'line', x1, y1, x2, y2, label, ends }   (ends: a tick at each end, for a distance)
 *                at:'left'|'right'|'above'|'below' asks for the label on that side; without it the page picks a side that covers nothing.
 * case.notes[step] = { text, source }
 *
 * The patient's right is on the viewer's left. "Left" and "right" in this file always mean the patient's.
 * Sources: Radiology Masterclass, opened page by page on 2026-12-22, and PMC articles. Changes since Edition 2 are in signoff.json.
 */
(function () {
  'use strict';

  var RM = 'https://www.radiologymasterclass.co.uk/tutorials/chest/';
  var Q = RM + 'chest_quality/chest_xray_quality_', P = RM + 'chest_pathology/chest_pathology_page', TB = RM + 'chest_tubes/chest_xray_';

  // The answers, named once so that a key can never miss its option by a letter.
  var A = {
    pa: 'Adequate, taken from behind (PA)', ap: 'Adequate, taken from the front (AP)', rot: 'Rotated', shallow: 'Shallow breath', under: 'Underpenetrated (too white)',
    clearSc: 'Normal, shoulder blades clear of the lungs', overSc: 'Normal, shoulder blades over the lungs', gasR: 'Gas in the right chest wall', gasL: 'Gas in the left chest wall',
    mid: 'Central', toL: 'Pushed to the left', toR: 'Pushed to the right',
    clear: 'Clear', lll: 'Left lower lobe consolidation', rll: 'Right lower lobe consolidation', rml: 'Right middle lobe consolidation',
    ptxR: 'Right pneumothorax', ptxL: 'Left pneumothorax', eff: 'Pleural effusion', edema: 'Interstitial edema, both sides', mass: 'Mass',
    heartN: 'Normal heart and upper mediastinum', big: 'Enlarged (CTR over 0.5)', noSize: 'Cannot be sized on this film', shift: 'Pushed to one side', wide: 'Upper mediastinum widened', lostR: 'Right heart border lost',
    sharp: 'Normal: both domes and angles sharp, at the usual height', blunt: 'Costophrenic angle blunted', air: 'Air under the diaphragm', lostD: 'A dome border is lost', flat: 'One dome pushed down and flat', high: 'Both domes high',
    none: 'None', ettOk: 'Breathing tube, tip above the carina', ettR: 'Breathing tube in the right main bronchus', cvc: 'Central line only', ng: 'NG tube only', drain: 'Chest drain'
  };

  // The fixed sequence. Read every chest film in this order, every time.
  var algorithm = [
    {
      n: 1, id: 'adequacy', label: 'Adequacy',
      question: 'Can you trust this film, and which way was it taken?',
      how: 'Rotation: the spinous processes sit midway between the ends of the clavicles. Breath: the diaphragm crosses the 5th to 7th anterior rib. Penetration: the vertebrae just show behind the heart. Then PA or AP: read the label.',
      options: [A.pa, A.ap, A.rot, A.shallow, A.under],
      source: Q + 'start'
    },
    {
      n: 2, id: 'periphery', label: 'Periphery',
      question: 'What do the edges show: bones, shoulder blades, soft tissue?',
      how: 'Start outside the lungs, where findings are missed. Follow the clavicles and ribs. Find the inner edge of each shoulder blade: clear of the lungs on a PA film, over them on an AP film. Irregular dark streaks in the chest wall are gas.',
      options: [A.clearSc, A.overSc, A.gasR, A.gasL],
      source: P + '010'
    },
    {
      n: 3, id: 'airway', label: 'Airway',
      question: 'Is the trachea central?',
      how: 'Follow the dark column of the trachea from the neck to the carina. First check that the patient is not rotated. If it has moved, ask whether it was pushed (air, fluid or a mass on the other side) or pulled (lost lung volume on the same side). Left and right are the patient\'s.',
      options: [A.mid, A.toL, A.toR],
      source: P + '1'
    },
    {
      n: 4, id: 'lungs', label: 'Lungs and pleura',
      question: 'What do the lungs and the pleura show?',
      how: 'Compare the two sides, zone by zone. White with dark branching airways in it is consolidation. White at the base with a surface that curves up at the side is fluid. A thin white line with nothing beyond it is a pneumothorax. Short horizontal lines at the edges are interstitial edema.',
      options: [A.clear, A.lll, A.rll, A.rml, A.ptxR, A.ptxL, A.eff, A.edema, A.mass],
      source: P + '3'
    },
    {
      n: 5, id: 'heart', label: 'Heart and mediastinum',
      question: 'What do the heart and mediastinum show?',
      how: 'On a PA film the heart should be no more than half as wide as the chest. An AP view, rotation or a shallow breath makes it look bigger, so a heart that looks large there cannot be called large. Then check that both borders are sharp and the upper mediastinum is narrow.',
      options: [A.heartN, A.big, A.noSize, A.shift, A.wide, A.lostR],
      source: P + '8'
    },
    {
      n: 6, id: 'diaphragm', label: 'Diaphragm',
      question: 'What do the domes and the costophrenic angles show?',
      how: 'Two smooth domes, the right a little higher, with sharp angles at the sides. A border that vanishes has something solid against it. A blunt angle usually means fluid. A dark crescent under the dome on an upright film is free air.',
      options: [A.sharp, A.blunt, A.air, A.lostD, A.flat, A.high],
      source: P + '7'
    },
    {
      n: 7, id: 'lines', label: 'Lines and devices',
      question: 'What tubes or lines are there, and where do they end?',
      how: 'Follow every device to its tip. Breathing tube: about 5 cm above the carina. NG tube: down the midline and at least 10 cm past the place where the gullet meets the stomach. Central line: in the superior vena cava, or at the cavoatrial junction for chemotherapy. Chest drain for air: toward the top of the chest.',
      options: [A.none, A.ettOk, A.ettR, A.cvc, A.ng, A.drain],
      source: TB + 'tubes_start'
    },
    {
      n: 8, id: 'impression', label: 'Impression',
      question: 'Pull it together: what is the read?',
      how: 'Say the most important finding first, then the others, then what the film does not show. End with what it means or what to do next.',
      options: null,
      source: RM + 'chest_system/chest_system_start'
    }
  ];

  var teaching = {
    approach: 'Read every film the same way, outside in. Check quality first: a film you cannot trust is not worth interpreting. Then look on purpose at the edges, the bones and soft tissues, before the lungs pull your eye in. Then work down and in: airway, lungs, heart and mediastinum, diaphragm. Finish by accounting for every line and device. The order matters more than speed, because it stops you from quitting after the first finding.',
    ripe: [
      { k: 'Rotation', v: 'The spinous processes should sit midway between the medial ends of the clavicles. If not, the patient is rotated and the mediastinum and heart will look distorted.' },
      { k: 'Inspiration', v: 'The diaphragm should cross the 5th to 7th anterior rib at the middle of the clavicle, which leaves about 8 to 10 posterior ribs above it. Fewer means a shallow breath, which crowds the markings and makes the heart look larger.' },
      { k: 'Penetration', v: 'The vertebrae should be just visible through the heart. Too white is underpenetrated; too black is overpenetrated.' },
      { k: 'Projection', v: 'PA is the standard upright film. AP, often portable, magnifies the heart, so an enlarged heart cannot be called on an AP film. A heart that looks normal on AP is not enlarged.' }
    ],
    signs: [
      { name: 'Silhouette sign', meaning: 'A border that disappears (heart, diaphragm) means the opacity touches it, which tells you which lobe is involved.' },
      { name: 'Air bronchogram', meaning: 'Dark, air-filled bronchi seen through white lung. A characteristic sign of consolidation.' },
      { name: 'Meniscus', meaning: 'Fluid whose upper surface curves up toward the side, hiding the costophrenic angle and part of the dome.' },
      { name: 'Pleural line', meaning: 'A thin white line with no lung markings beyond it is a pneumothorax. Over 2 cm from the chest wall at the level of the hilum is large.' }
    ],
    reviewAreas: 'Before you sign off, go back to the places that hide things: the apices, behind the heart, the costophrenic angles, under the diaphragm, and the bones.'
  };

  /* ---- places on the drawn film (600 by 720 px): given in pixels here, handed out as fractions ---- */
  var W = 600, H = 720;
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function box(x0, y0, x1, y1, label) { return { shape: 'box', x: r3(x0 / W), y: r3(y0 / H), w: r3((x1 - x0) / W), h: r3((y1 - y0) / H), label: label || '' }; }
  function oval(x0, y0, x1, y1, label) { var b = box(x0, y0, x1, y1, label); b.shape = 'ellipse'; return b; }
  function line(x1, y1, x2, y2, label) { return { shape: 'line', x1: r3(x1 / W), y1: r3(y1 / H), x2: r3(x2 / W), y2: r3(y2 / H), label: label || '' }; }
  function span(x1, x2, y, label) { var l = line(x1, y, x2, y, label); l.ends = true; return l; }         // a distance, with a tick at each end
  function put(at, m) { m.at = at; return m; }
  // the heart's width against the chest's, from the same numbers the engine draws with
  function ctr(v, y) { var w = v * 476; y = y || 478; return [span(300 - w * 0.33, 300 + w * 0.67, y, 'heart'), span(62, 538, y + 28, 'chest')]; }   // y: where the heart is widest
  var SPINE_MID = oval(262, 84, 338, 160, 'spinous processes');
  var HIGH_DOMES = [line(110, 414, 262, 406, 'right dome'), line(338, 426, 490, 434, 'left dome')];     // a shallow breath: 120 px, about 7 cm, higher than a full one
  var ANGLES = [oval(48, 552, 104, 612, 'right angle'), oval(498, 570, 554, 630, 'left angle')];
  var E = {
    pa: { say: 'Not rotated, a full breath, and the spine just shows behind the heart. No portable label: a PA film.', marks: [SPINE_MID] },
    ap: { say: 'Labelled AP PORTABLE. It is straight, with a full breath, so it can be read. Heart size is the one thing it cannot give you.', marks: [box(418, 32, 576, 62, 'label'), SPINE_MID] },
    clearSc: { say: 'Bones intact. The shoulder blades sit outside the lungs, as they should on a PA film.', marks: [box(38, 128, 82, 340, 'shoulder blade'), box(518, 128, 562, 340, 'shoulder blade')] },
    overSc: { say: 'Bones intact. The inner edges of the shoulder blades lie over the lungs, which is what an AP film does.', marks: [line(128, 190, 134, 300, 'inner edge'), line(472, 190, 466, 300, 'inner edge')] },
    mid: { say: 'The dark column runs straight down the middle to the carina.', marks: [box(284, 60, 316, 256, 'trachea')] },
    clear: { say: 'Markings reach the edges on both sides, and no zone is whiter or blacker than its partner.', marks: [] },
    sharp: { say: 'Two smooth domes, the right a little higher, and two sharp angles, with no dark crescent beneath.', marks: ANGLES },
    none: { say: 'No tube, line or device.', marks: [] },
    heartN: function (v) { return { say: 'The heart is ' + Math.round(v * 100) + ' percent of the width of the chest, and both borders are sharp.', marks: ctr(v) }; },
    noSize: { say: 'It looks large, but an AP film magnifies the heart. It cannot be called enlarged here.', marks: ctr(0.55) }
  };

  var cases = [
    {
      id: 'normal', title: 'Before a planned operation', source: RM + 'chest_home_anatomy/chest_anatomy_start',
      given: ['airway'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.45, mediastinum: 'normal', gastricBubble: true, lines: [] },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.clear, heart: A.heartN, diaphragm: A.sharp, lines: A.none,
        impression: 'Normal chest radiograph. Adequate PA film, clear lungs, normal heart and mediastinum, sharp costophrenic angles.'
      },
      evidence: { adequacy: E.pa, periphery: E.clearSc, airway: E.mid, lungs: E.clear, heart: E.heartN(0.45), diaphragm: E.sharp, lines: E.none }
    },
    {
      id: 'lll-pneumonia', title: 'Fever and a cough', source: P + '7',
      given: ['periphery', 'airway', 'lines'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.46, mediastinum: 'normal', gastricBubble: true, lines: [], consolidation: { side: 'L', zone: 'lower', silhouette: 'diaphragm' } },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.lll, heart: A.heartN, diaphragm: A.lostD, lines: A.none,
        impression: 'Left lower lobe pneumonia. Consolidation in the left lower zone with air bronchograms, and the left dome border is lost where the lobe rests on it. Correlate clinically and treat.'
      },
      evidence: {
        adequacy: E.pa, periphery: E.clearSc, airway: E.mid,
        lungs: { say: 'White lung at the left base with dark branching airways running through it.', marks: [box(326, 356, 534, 550, 'consolidation')] },
        heart: { say: 'The heart is 46 percent of the width of the chest. Its border still shows, because the lower lobe lies behind it.', marks: ctr(0.46) },
        diaphragm: { say: 'Most of the left dome has vanished; the right one is still a clean line. The left angle is still sharp, which speaks against fluid.', marks: [box(326, 516, 476, 566, 'left dome lost'), oval(484, 548, 548, 612, 'left angle')] },
        lines: E.none
      },
      notes: { diaphragm: { text: 'The lower lobes rest on the diaphragm, so lower lobe consolidation wipes out the dome beside it.', source: P + '7' } }
    },
    {
      id: 'tension-ptx', title: 'Short of breath after a fall', source: 'https://europepmc.org/article/PMC/PMC13448134',
      given: ['adequacy', 'lines'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'left', ctr: 0.45, mediastinum: 'shift-left', gastricBubble: true, lines: [], pneumothorax: { side: 'R', size: 'tension' }, subcutaneousEmphysema: 'R' },
      read: {
        adequacy: A.pa, periphery: A.gasR, airway: A.toL, lungs: A.ptxR, heart: A.shift, diaphragm: A.flat, lines: A.none,
        impression: 'Right tension pneumothorax. A large right pneumothorax pushes the trachea and heart to the left and the right dome down, with gas in the chest wall. A clinical emergency: decompress at once, without waiting for more imaging.'
      },
      evidence: {
        adequacy: E.pa,
        periphery: { say: 'Dark streaks run through the soft tissue of the right chest wall: gas.', marks: [box(6, 160, 66, 480, 'gas')] },
        airway: { say: 'The trachea bends to the left, away from the pneumothorax. It has been pushed.', marks: [box(286, 120, 342, 258, 'trachea')] },
        lungs: { say: 'The right lung has shrunk to the hilum. Beyond its edge there is only black.', marks: [box(66, 150, 160, 550, 'no markings')] },
        heart: { say: 'The heart lies too far to the left, away from the air.', marks: [box(258, 330, 484, 566, 'heart')] },
        diaphragm: { say: 'The right dome is pushed down and has lost its curve.', marks: [box(74, 548, 262, 606, 'flat dome')] },
        lines: E.none
      },
      notes: { lungs: { text: 'Shift of the trachea or mediastinum away from a pneumothorax means tension. Do not wait for a second film.', source: P + '4' } }
    },
    {
      id: 'left-effusion', title: 'More breathless over two weeks', source: P + '4',
      given: ['adequacy', 'heart', 'periphery', 'lines'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.47, mediastinum: 'normal', gastricBubble: true, lines: [], effusion: { side: 'L', size: 'moderate' } },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.eff, heart: 'Not enlarged; the fluid hides its lower left border', diaphragm: A.blunt + '|' + A.lostD, lines: A.none,
        impression: 'Moderate left pleural effusion. The left costophrenic angle and dome are hidden by an even white shadow whose surface rises at the side. The trachea is central, so nothing has been pushed. Consider a diagnostic tap.'
      },
      evidence: {
        adequacy: E.pa, periphery: E.clearSc, airway: { say: 'The trachea is central: this much fluid has not pushed it.', marks: E.mid.marks },
        lungs: { say: 'Even white at the left base, with an upper surface that curves up at the side. No airways show through it.', marks: [box(392, 416, 540, 610, 'fluid')] },
        heart: { say: 'Under half the width of the chest. The lowest part of its left border is lost in the fluid.', marks: ctr(0.47) },
        diaphragm: { say: 'The fluid fills the left angle and hides the left dome: both answers are right. The right side is still sharp.', marks: [oval(486, 548, 554, 626, 'angle blunted'), box(326, 516, 480, 566, 'dome lost'), ANGLES[0]] },
        lines: E.none
      },
      notes: { lungs: { text: 'Upright, fluid gathers round the base and forms a meniscus: a curved line that hides the angle and part or all of the dome.', source: P + '4' } }
    },
    {
      id: 'chf', title: 'Breathless lying flat', source: P + '8',
      given: ['airway', 'diaphragm', 'lines'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.62, mediastinum: 'normal', gastricBubble: true, lines: [], edema: true },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.edema, heart: A.big, diaphragm: A.sharp, lines: A.none,
        impression: 'Enlarged heart with pulmonary venous congestion, consistent with heart failure. The heart is over half the width of the chest on this PA film, the upper-zone vessels are full, and there are septal lines at both bases.'
      },
      evidence: {
        adequacy: E.pa, periphery: E.clearSc, airway: E.mid,
        lungs: { say: 'Haze round both hila, thick upper vessels, and short horizontal lines at the edges of the bases.', marks: [box(62, 384, 116, 512, 'septal lines'), box(484, 404, 538, 532, 'septal lines')] },
        heart: { say: 'The heart is 62 percent of the width of the chest. Over 50 on a PA film is enlarged.', marks: ctr(0.62) },
        diaphragm: E.sharp, lines: E.none
      },
      notes: { heart: { text: 'When the heart is large, look for failure: full upper-zone vessels, septal (Kerley B) lines and effusions.', source: P + '8' } }
    },
    {
      id: 'ett-malposition', title: 'Intensive care, film after a procedure', source: TB + 'et_tube_misplaced',
      given: ['airway', 'diaphragm'],
      render: { projection: 'AP', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.55, mediastinum: 'normal', gastricBubble: true, lines: [{ type: 'ETT', pos: 'rightmain' }, { type: 'NG', pos: 'stomach' }] },
      read: {
        adequacy: A.ap, periphery: A.overSc, airway: A.mid, lungs: A.clear, heart: A.noSize, diaphragm: A.sharp, lines: A.ettR,
        impression: 'The breathing tube has gone into the right main bronchus. Withdraw it until the tip sits about 5 cm above the carina, then repeat the film: ventilating one lung can collapse the other. The NG tube ends below the diaphragm. AP film, so heart size cannot be judged.'
      },
      evidence: {
        adequacy: E.ap, periphery: E.overSc, airway: E.mid, lungs: E.clear, heart: E.noSize, diaphragm: E.sharp,
        lines: { say: 'Follow the bright stripe: it passes the carina and ends in the right main bronchus.', marks: [oval(236, 262, 286, 312, 'tip'), oval(284, 236, 318, 268, 'carina')] }
      },
      notes: { lines: { text: 'With the neck straight the tip belongs about 5 cm above the carina, give or take 2.', source: 'https://europepmc.org/article/PMC/PMC9954842' } }
    },
    {
      id: 'rotated', title: 'Cancer ward, restless patient', source: Q + 'rotation',
      given: ['periphery', 'airway', 'diaphragm'],
      render: { projection: 'AP', inspiration: 'adequate', rotation: 0.7, penetration: 'adequate', trachea: 'central', ctr: 0.53, mediastinum: 'normal', gastricBubble: true, lines: [{ type: 'CVC', pos: 'cavoatrial' }] },
      read: {
        adequacy: A.rot, periphery: A.overSc, airway: 'Cannot be judged while the patient is rotated', lungs: A.clear, heart: A.noSize, diaphragm: A.sharp, lines: A.cvc,
        impression: 'The patient is rotated to the right: the spinous processes are not midway between the clavicles. That distorts the heart and mediastinum, so do not call them. Lungs clear. A central line for chemotherapy ends at the cavoatrial junction. Repeat the film if the answer matters.'
      },
      evidence: {
        adequacy: { say: 'The spinous processes belong midway between the clavicles. Here they touch the left one.', marks: [put('above', line(311, 84, 311, 214, 'spinous processes')), put('left', oval(241, 112, 277, 148, 'right clavicle')), put('right', oval(293, 112, 329, 148, 'left clavicle')), put('below', span(259, 311, 172, 'gap'))] },
        periphery: E.overSc,
        airway: { say: 'Rotation alone can make a trachea look pushed, so this step waits for a straight film.', marks: [] },
        lungs: E.clear,
        heart: { say: 'AP and rotated: two reasons not to trust the size of this heart.', marks: ctr(0.53) },
        diaphragm: E.sharp,
        lines: { say: 'A line enters under the right clavicle, turns down beside the spine and ends about two vertebrae below the carina.', marks: [oval(244, 296, 288, 340, 'tip')] }
      },
      notes: { adequacy: { text: 'Ask whether the rotation matters. It misleads about the trachea, the size of the heart and the density of the lungs.', source: Q + 'rotation' } }
    },
    {
      id: 'pneumoperitoneum', title: 'Severe abdominal pain', source: P + '7',
      given: ['adequacy', 'airway', 'lines'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.46, mediastinum: 'normal', gastricBubble: true, lines: [], freeAir: true },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.clear, heart: A.heartN, diaphragm: A.air, lines: A.none,
        impression: 'Free air under the right dome on this upright film: a perforated bowel until proven otherwise. Urgent surgical review.'
      },
      evidence: {
        adequacy: E.pa, periphery: E.clearSc, airway: E.mid, lungs: E.clear, heart: E.heartN(0.46),
        diaphragm: { say: 'A dark crescent lies between the right dome and the liver. The bubble on the left is only the stomach.', marks: [box(92, 520, 262, 574, 'free air')] }, lines: E.none
      },
      notes: { diaphragm: { text: 'Look under the diaphragm on every chest film. Air there is a sign of a perforated bowel.', source: P + '7' } }
    },
    {
      id: 'rml-pneumonia', title: 'Fever, one week', source: P + '5',
      given: ['adequacy', 'periphery', 'airway'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.46, mediastinum: 'normal', gastricBubble: true, lines: [], consolidation: { side: 'R', zone: 'mid', silhouette: 'heart' } },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.rml, heart: A.lostR, diaphragm: A.sharp, lines: A.none,
        impression: 'Right middle lobe pneumonia. Consolidation in the right middle and lower zones wipes out the right heart border and leaves the right dome sharp, which places it in the middle lobe. Correlate clinically and treat.'
      },
      evidence: {
        adequacy: E.pa, periphery: E.clearSc, airway: E.mid,
        lungs: { say: 'White lung beside the heart on the right, with the dome below it still clean.', marks: [box(70, 312, 270, 482, 'consolidation')] },
        heart: { say: 'The right heart border has vanished. The left one is still a clean line.', marks: [box(214, 330, 256, 482, 'border lost')] },
        diaphragm: { say: 'Both domes and both angles are sharp. A full lower lobe would have wiped out the right dome.', marks: [line(110, 534, 262, 526, 'right dome'), ANGLES[0]] },
        lines: E.none
      },
      notes: { heart: { text: 'The middle lobe touches the right heart border. When the lobe fills, the border goes.', source: P + '5' } }
    },
    {
      id: 'rll-pneumonia', title: 'Fever and confusion, seen in the emergency room', source: P + '7',
      given: ['airway', 'heart', 'lines'],
      render: { projection: 'AP', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.54, mediastinum: 'normal', gastricBubble: true, lines: [], consolidation: { side: 'R', zone: 'lower', silhouette: 'diaphragm' } },
      read: {
        adequacy: A.ap, periphery: A.overSc, airway: A.mid, lungs: A.rll, heart: A.noSize, diaphragm: A.lostD, lines: A.none,
        impression: 'Right lower lobe pneumonia. Consolidation at the right base with air bronchograms, and the right dome border is lost. AP film, so heart size cannot be judged. Correlate clinically and treat.'
      },
      evidence: {
        adequacy: E.ap, periphery: E.overSc, airway: E.mid,
        lungs: { say: 'White lung at the right base with dark branching airways running through it.', marks: [box(66, 372, 280, 532, 'consolidation')] },
        heart: E.noSize,
        diaphragm: { say: 'Most of the right dome has vanished; the left one is still a clean line. The right angle is still sharp, which speaks against fluid.', marks: [box(132, 500, 274, 552, 'right dome lost'), oval(58, 530, 122, 594, 'right angle')] }, lines: E.none
      },
      notes: { diaphragm: { text: 'A lost dome points to the lower lobe. A lost right heart border would point to the middle lobe.', source: P + '7' } }
    },
    {
      id: 'left-ptx', title: 'Chest pain after a fall from a ladder', source: P + '4',
      given: ['adequacy', 'diaphragm', 'lines'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.45, mediastinum: 'normal', gastricBubble: true, lines: [], pneumothorax: { side: 'L', size: 'moderate' }, subcutaneousEmphysema: 'L' },
      read: {
        adequacy: A.pa, periphery: A.gasL, airway: A.mid, lungs: A.ptxL, heart: A.heartN, diaphragm: A.sharp, lines: A.none,
        impression: 'Left pneumothorax, more than 2 cm from the chest wall at the hilum, so large. The trachea and heart are central: no tension on this film. Gas in the left chest wall. Look again for a rib fracture.'
      },
      evidence: {
        adequacy: E.pa,
        periphery: { say: 'Dark streaks run through the soft tissue of the left chest wall: gas.', marks: [box(534, 160, 594, 480, 'gas')] },
        airway: { say: 'The trachea is still central, so there is no tension yet.', marks: E.mid.marks },
        lungs: { say: 'A thin white line runs down inside the left ribs, with no markings beyond it.', marks: [line(407, 150, 463, 210), line(463, 210, 486, 300, 'edge of the lung'), line(486, 300, 490, 450)] },
        heart: E.heartN(0.45), diaphragm: E.sharp, lines: E.none
      },
      notes: { airway: { text: 'The trachea is the question to answer first in any pneumothorax. Central: no sign of tension. Pushed away: an emergency.', source: P + '4' } }
    },
    {
      id: 'rul-mass', title: 'Weight loss and an old cough', source: P + '3',
      given: ['adequacy', 'periphery', 'airway', 'diaphragm', 'lines'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.45, mediastinum: 'normal', gastricBubble: true, lines: [], mass: { side: 'R', zone: 'upper', r: 28 } },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.mass, heart: A.heartN, diaphragm: A.sharp, lines: A.none,
        impression: 'A rounded mass in the right upper zone. In a patient losing weight this is lung cancer until proven otherwise: arrange a CT.'
      },
      evidence: {
        adequacy: E.pa, periphery: E.clearSc, airway: E.mid,
        lungs: { say: 'A round white shadow in the right upper zone. The same place on the left is clear.', marks: [oval(112, 162, 188, 238, 'mass')] },
        heart: E.heartN(0.45), diaphragm: E.sharp, lines: E.none
      },
      notes: { lungs: { text: 'Compare the same zone on both sides. That is how small and hidden shadows are found.', source: P + '3' } }
    },
    {
      id: 'wide-mediastinum', title: 'Sudden pain between the shoulder blades', source: P + '9',
      given: ['periphery', 'lungs', 'diaphragm', 'lines'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'right', ctr: 0.47, mediastinum: 'wide', gastricBubble: true, lines: [] },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.toR, lungs: A.clear, heart: A.wide, diaphragm: A.sharp, lines: A.none,
        impression: 'The upper mediastinum is wide and the trachea is pushed to the right, on a straight PA film with a full breath, so the widening is likely to be real. With this pain, think of the aorta: urgent CT angiogram.'
      },
      evidence: {
        adequacy: E.pa, periphery: E.clearSc,
        airway: { say: 'The trachea bends to the right, away from the swollen shadow of the aorta.', marks: [box(258, 120, 314, 258, 'trachea')] },
        lungs: E.clear,
        heart: { say: 'The shadow above the heart is too wide on both sides, and the aortic knob is lost in it.', marks: [box(232, 160, 400, 300, 'upper mediastinum')] },
        diaphragm: E.sharp, lines: E.none
      },
      notes: { heart: { text: 'Rotation, a shallow breath or an AP view can all fake a wide mediastinum. On a good PA film it is likely to be genuine.', source: P + '9' } }
    },
    {
      id: 'shallow-breath', title: 'The day after abdominal surgery', source: Q + 'inspiration',
      given: ['airway', 'lungs'],
      render: { projection: 'AP', inspiration: 'poor', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.55, mediastinum: 'normal', gastricBubble: true, lines: [{ type: 'NG', pos: 'stomach' }] },
      read: {
        adequacy: A.shallow, periphery: A.overSc, airway: A.mid, lungs: 'Markings crowded at the bases', heart: A.noSize, diaphragm: A.high, lines: A.ng,
        impression: 'A shallow breath. Both domes are high, which crowds the markings at the bases and makes the heart look large; neither can be called. The NG tube ends in the stomach. Repeat with a full breath if there is doubt.'
      },
      evidence: {
        adequacy: { say: 'The domes ride high. Count the posterior ribs above the right one: seven, where a full breath leaves 8 to 10.', marks: HIGH_DOMES },
        periphery: E.overSc, airway: E.mid,
        lungs: { say: 'The bases look dense because the lungs are not filled. That can pass for pneumonia.', marks: [] },
        heart: { say: 'High domes push the heart up and out, and the film is AP. Its size cannot be judged.', marks: ctr(0.55, 362) },
        diaphragm: { say: 'Both domes are high, and both angles are still sharp.', marks: HIGH_DOMES },
        lines: { say: 'A thin bright line runs down the middle and ends in the stomach.', marks: [oval(379, 441, 429, 491, 'tip')] }
      },
      notes: { adequacy: { text: 'An incomplete breath raises the diaphragm, exaggerates the heart and hides the bases.', source: Q + 'inspiration' } }
    },
    {
      id: 'central-line', title: 'Clinic visit between treatments', source: TB + 'central_line_anatomy',
      given: ['adequacy', 'periphery', 'airway', 'diaphragm'],
      render: { projection: 'PA', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.46, mediastinum: 'normal', gastricBubble: true, lines: [{ type: 'CVC', pos: 'cavoatrial' }] },
      read: {
        adequacy: A.pa, periphery: A.clearSc, airway: A.mid, lungs: A.clear, heart: A.heartN, diaphragm: A.sharp, lines: A.cvc,
        impression: 'A central line enters on the right and ends at the cavoatrial junction, where a chemotherapy line may sit. No pneumothorax. No other finding.'
      },
      evidence: {
        adequacy: E.pa, periphery: E.clearSc, airway: E.mid,
        lungs: { say: 'Clear on both sides. After any central line, look for the edge of a pneumothorax: there is none.', marks: [] },
        heart: E.heartN(0.46), diaphragm: E.sharp,
        lines: { say: 'A line enters under the right clavicle, turns down beside the spine and ends about two vertebrae below the carina.', marks: [oval(244, 296, 288, 340, 'tip')] }
      },
      notes: { lines: { text: 'For short-term use the tip belongs in the superior vena cava, at or just above the carina. For chemotherapy it may sit lower, at the cavoatrial junction.', source: TB + 'central_line_anatomy' } }
    },
    {
      id: 'icu-edema', title: 'Intensive care, day two', source: TB + 'et_tubes_anatomy',
      given: ['periphery', 'airway', 'diaphragm'],
      render: { projection: 'AP', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.57, mediastinum: 'normal', gastricBubble: true, edema: true, lines: [{ type: 'ETT', pos: 'good' }] },
      read: {
        adequacy: A.ap, periphery: A.overSc, airway: A.mid, lungs: A.edema, heart: A.noSize, diaphragm: A.sharp, lines: A.ettOk,
        impression: 'The breathing tube is well placed, with its tip about 4 cm above the carina. Interstitial edema on both sides. AP film, so the heart cannot be called enlarged.'
      },
      evidence: {
        adequacy: E.ap, periphery: E.overSc, airway: E.mid,
        lungs: { say: 'Haze round both hila and short horizontal lines at the edges of the bases.', marks: [box(62, 384, 116, 512, 'septal lines'), box(484, 404, 538, 532, 'septal lines')] },
        heart: E.noSize, diaphragm: E.sharp,
        lines: { say: 'The tube ends well above the point where the airway divides.', marks: [oval(282, 162, 318, 200, 'tip'), oval(284, 236, 318, 268, 'carina')] }
      },
      notes: { lines: { text: 'With the neck straight the tip belongs about 5 cm above the carina, give or take 2. Bending the neck pushes it down; stretching it pulls it up.', source: 'https://europepmc.org/article/PMC/PMC9954842' } }
    },
    {
      id: 'chest-drain', title: 'After a procedure in the emergency room', source: TB + 'chest_drain',
      given: ['airway', 'heart', 'diaphragm'],
      render: { projection: 'AP', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'central', ctr: 0.53, mediastinum: 'normal', gastricBubble: true, lines: [{ type: 'chesttube', side: 'R' }], pneumothorax: { side: 'R', size: 'small' }, subcutaneousEmphysema: 'R' },
      read: {
        adequacy: A.ap, periphery: A.gasR, airway: A.mid, lungs: A.ptxR, heart: A.noSize, diaphragm: A.sharp, lines: A.drain,
        impression: 'A right chest drain points up toward the top of the chest, the right place for air. A small rim of pneumothorax remains, with gas in the right chest wall. The trachea is central. Repeat the film to be sure the lung comes up.'
      },
      evidence: {
        adequacy: E.ap,
        periphery: { say: 'Dark streaks run through the soft tissue of the right chest wall: gas.', marks: [box(6, 160, 66, 480, 'gas')] },
        airway: E.mid,
        lungs: { say: 'A thin white line inside the right ribs, with a narrow black rim beyond it.', marks: [line(167, 150, 111, 210), line(111, 210, 88, 300, 'edge of the lung'), line(88, 300, 84, 450)] },
        heart: E.noSize, diaphragm: E.sharp,
        lines: { say: 'A thick bright tube enters at the side and runs up toward the apex.', marks: [oval(130, 150, 172, 192, 'tip'), box(16, 296, 124, 478, 'drain')] }
      },
      notes: { lines: { text: 'A drain for air is aimed at the top of the chest; one for fluid, at the bottom.', source: TB + 'chest_drain' } }
    },
    {
      id: 'right-effusion-large', title: 'Too breathless to lie down', source: P + '4',
      given: ['adequacy', 'diaphragm', 'lines'],
      render: { projection: 'AP', inspiration: 'adequate', rotation: 0, penetration: 'adequate', trachea: 'left', ctr: 0.52, mediastinum: 'shift-left', gastricBubble: true, lines: [], effusion: { side: 'R', size: 'large' } },
      read: {
        adequacy: A.ap, periphery: A.overSc, airway: A.toL, lungs: A.eff, heart: A.shift + '|' + A.lostR + '|' + A.noSize, diaphragm: 'Right dome and angle hidden by the fluid', lines: A.none,
        impression: 'Large right pleural effusion that pushes the trachea and heart to the left. Drain it, and send the fluid.'
      },
      evidence: {
        adequacy: E.ap, periphery: E.overSc,
        airway: { say: 'The trachea bends to the left, away from the white side. It has been pushed.', marks: [box(286, 120, 342, 258, 'trachea')] },
        lungs: { say: 'The lower right chest is evenly white, and its upper surface climbs at the side.', marks: [box(62, 316, 292, 590, 'fluid')] },
        heart: { say: 'The heart lies too far to the left, away from the fluid, which hides the lower part of its right border. An AP film cannot give its size.', marks: [box(276, 330, 504, 556, 'heart'), put('left', box(232, 424, 272, 528, 'border lost'))] },
        diaphragm: { say: 'No dome and no angle can be seen on the right.', marks: [box(62, 510, 270, 600, 'hidden')] }, lines: E.none
      },
      notes: { airway: { text: 'Anything that adds volume or pressure to one side pushes the trachea away from it. Lost volume pulls it closer.', source: P + '1' } }
    }
  ];

  // the steps a quiz asks for one film, in order (the impression is written, never scored)
  function asked(c) { return algorithm.filter(function (s) { return s.options && (c.given || []).indexOf(s.id) < 0; }).map(function (s) { return s.id; }); }

  // what stands on the page, already read, while a quiz asks this step: only the given steps before it (see reads.js)
  function printed(c, step) { var ids = algorithm.map(function (s) { return s.id; }); return (c.given || []).filter(function (g) { return ids.indexOf(g) < ids.indexOf(step); }); }

  window.CXR_READS = { algorithm: algorithm, teaching: teaching, cases: cases, asked: asked, printed: printed, answers: A };   // answers: cxr-films.js uses the same names
})();
