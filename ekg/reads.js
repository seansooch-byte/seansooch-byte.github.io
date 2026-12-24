/* Read the EKG: data layer, the source of truth for the 12-lead study (Edition 3, December 2026).
 * window.ECG_READS = { algorithm (8 steps), teaching, cases (14), asked(case), printed(case, step) }
 *
 * What is DRAWN lives in vectors.js. This file holds what is SAID: the steps, the keys, the evidence and the notes.
 * Interval numbers here (`ms`) must equal vectors.js; src/test-engine.mjs and src/check-data.mjs both check it.
 *
 * case.read[step]      the key. "A|B" lists alternates that are both right.
 * case.given           steps printed already read in quiz mode and not scored, so that "always normal" does not pay.
 *                      printed(case, step) says which of them stand on the page while a step is asked: only the ones before it.
 *                      All eight steps are still walked through in study mode, always in the same order.
 * case.evidence[step]  { say, marks }: one plain line, and where on the tracing to look.
 *                      marks: { type:'interval', name:'RR'|'PR'|'QRS'|'QT', lead, ms }
 *                             { type:'wave', wave:'P'|'F'|'QRS'|'R'|'S'|'ST'|'T'|'baseline', leads, dir:'up'|'down'|'none' }
 *                             beside: true on an ST mark is a lead that rises with its neighbours but does not name the wall. Every lead over
 *                             its limit carries a mark and stands in the words (test-engine.mjs); the opening figure shades it and does not list it.
 *                             { type:'count' }   numbers every QRS on the ten seconds of lead II
 *                      dir is printed on the record as a word, so 'up' and 'down' must be true of the wave as it is drawn (test-engine.mjs
 *                      measures it). A direction of the QRS answers the axis question: it may stand only where the axis is asked or already read.
 * case.notes[step]     { text, source }: the territory notes, shown after the answer.
 *
 * Every clinical change since Edition 2 is listed, old beside new beside the source's words, in signoff.json.
 */
(function () {
  'use strict';

  var L = 'https://litfl.com/', MI = 'https://en.ecgpedia.org/wiki/Myocardial_Infarction', INFERIOR = 'https://en.ecgpedia.org/wiki/Inferior_MI';

  // Two of the axis answers are normal axes. Each says which leads are up, so that only one of them is true of any trace.
  var NORMAL_AXIS = 'Normal (I and aVF both up)';

  // The fixed sequence. Read every ECG in this order, every time.
  var algorithm = [
    {
      id: 'rate', label: 'Rate', n: 1,
      question: 'What is the ventricular rate?',
      how: 'Regular rhythm: 300 divided by the number of large boxes from R to R. Irregular rhythm: count the QRS complexes along lead II at the bottom, which runs for ten seconds, and multiply by 6. This trainer calls under 60 slow; LITFL draws that line at 50.',
      options: ['Bradycardic (< 60)', 'Normal (60-100)', 'Tachycardic (> 100)'],
      source: L + 'ecg-rate-interpretation/'
    },
    {
      id: 'rhythm', label: 'Rhythm', n: 2,
      question: 'What is the underlying rhythm?',
      how: 'Is it regular? Is there a P before every QRS and a QRS after every P? Is the P upright in II? If there is no P, look for flutter waves in II, III and aVF.',
      options: ['Sinus rhythm (60-100)', 'Sinus bradycardia', 'Sinus tachycardia', 'Atrial fibrillation', 'Atrial flutter', 'Junctional', 'Ventricular'],
      source: L + 'ecg-library/basics/'
    },
    {
      id: 'axis', label: 'Axis', n: 3,
      question: 'What is the QRS axis?',
      how: 'Look at I, then aVF, then II. I and aVF up: normal. I up and aVF down: lead II decides. II still up is a normal axis that leans left; II down is left axis deviation. I down and aVF up: right axis deviation. I and aVF down: extreme.',
      options: [NORMAL_AXIS, 'Normal, leaning left (aVF down, II up)', 'Left axis deviation', 'Right axis deviation', 'Extreme'],
      source: L + 'ecg-axis-interpretation/'
    },
    {
      id: 'intervals', label: 'Intervals', n: 4,
      question: 'Are the PR, QRS and QTc normal?',
      how: 'PR 120 to 200 ms. QRS under 120 ms. QTc (Bazett: QT divided by the square root of RR in seconds) up to 440 ms in men and 460 ms in women; over 500 ms raises the risk of torsades. Bazett reads too high above 100 a minute and too low below 60, so use Fridericia (cube root) there.',
      options: ['All normal', 'No PR to measure, QRS and QTc normal', 'PR prolonged', 'QRS wide', 'QTc prolonged'],
      source: L + 'qt-interval-ecg-library/'
    },
    {
      id: 'chambers', label: 'P, R and voltage', n: 5,
      question: 'What do the P waves, the R waves across the chest and the voltages show?',
      how: 'P over 2.5 mm tall in II: right atrial enlargement. R should grow from V1 to V4; an R of 3 mm or less in V3 is poor progression. S in V1 plus R in V5 or V6 of 35 mm or more: LVH. Tall R in V1 with a right axis: RVH. Tall R in V1 and V2 with a normal axis: think of the posterior wall.',
      options: ['None', 'Poor R-wave progression', 'Tall R in V1 and V2, axis normal', 'Right atrial enlargement', 'LVH', 'RVH'],
      source: L + 'r-wave-ecg-library/'
    },
    {
      id: 'ischemia', label: 'Ischemia / Infarct', n: 6,
      question: 'Is there ST elevation or depression, and in which territory?',
      how: 'ST elevation at the J point in two neighbouring leads: 1 mm or more, but in V2 and V3 2.5 mm (men under 40), 2 mm (men 40 and over) or 1.5 mm (women). Name the wall by its leads, then look for the mirror image opposite. ST depression with a tall R in V1 to V3 is the posterior wall seen from the front. A wide QRS shifts the ST the other way by itself.',
      options: ['None', 'Expected with the wide QRS', 'Anterior', 'Septal', 'Lateral', 'Inferior alone', 'Inferior and right ventricular', 'Posterior'],
      source: MI
    },
    {
      id: 'artery', label: 'Culprit artery', n: 7,
      question: 'Which coronary artery is the likely culprit?',
      how: 'Inferior: right coronary if ST is higher in III than in II and aVL is depressed; circumflex if V5 or V6 is up too. Anterior and septal: LAD. Lateral: circumflex or a diagonal branch of the LAD. Posterior: circumflex or right coronary.',
      options: ['None', 'RCA', 'LAD or its diagonal branch', 'LCx'],
      source: MI
    },
    {
      id: 'impression', label: 'Impression', n: 8,
      question: 'State your one-line impression.',
      how: 'Say it the same way every time: rate, rhythm, axis, intervals, then the headline finding.',
      options: null,
      source: L + 'ecg-library/basics/'
    }
  ];

  // Teaching reference content, surfaced inline during the read.
  var teaching = {
    planes: 'The limb leads (I, II, III, aVR, aVL, aVF) look at the heart from the front. The chest leads (V1 to V6) look at it in cross-section, from the front round to the left side.',
    hexaxial: [
      { lead: 'I', deg: 0 }, { lead: 'II', deg: 60 }, { lead: 'III', deg: 120 },
      { lead: 'aVR', deg: -150 }, { lead: 'aVL', deg: -30 }, { lead: 'aVF', deg: 90 }
    ],
    axisBoundaries: [
      { cls: 'Normal', range: '-30 to +90', leadI: 'up', aVF: 'up (down if it leans left)', note: 'I up, aVF down and II still up is a normal axis between 0 and -30.' },
      { cls: 'Left axis deviation', range: '-30 to -90', leadI: 'up', aVF: 'down', note: 'Lead II is down as well.' },
      { cls: 'Right axis deviation', range: '+90 to +180', leadI: 'down', aVF: 'up' },
      { cls: 'Extreme (northwest)', range: '-90 to -180', leadI: 'down', aVF: 'down' }
    ],
    axisNote: 'Sources differ: LITFL uses -30 as the lower limit of normal; some texts use 0. The border of right axis deviation is sometimes put at +100 to +110.',
    leadGroups: [
      { group: 'Inferior', leads: 'II, III, aVF' },
      { group: 'Septal', leads: 'V1, V2' },
      { group: 'Anterior', leads: 'V3, V4' },
      { group: 'Lateral', leads: 'I, aVL, V5, V6' }
    ],
    rwave: 'The R wave starts small in V1 and grows until it is the main wave in V6. R and S are about the same size in V3 or V4: that is the transition zone. An R of 3 mm or less in V3 is poor progression.',
    rwaveSource: L + 'poor-r-wave-progression-prwp-ecg-library/',
    // Territory -> leads -> artery -> reciprocal (MI localization). Each case carries its own copy in `notes`.
    territories: [
      { name: 'Inferior', ste: 'II, III, aVF', recip: 'aVL, I', artery: 'RCA in about 80 percent of people, LCx in the rest', arterySource: INFERIOR, teach: 'ST higher in III than in II, with aVL depressed more than I, points to the right coronary artery. Slow rhythms and AV block are common.', source: MI },
      { name: 'Septal', ste: 'V1 and V2', recip: 'usually none', artery: 'LAD (septal branches)', teach: 'ST elevation over 2.5 mm in V1, or a new right bundle branch block, suggests the LAD is blocked before its first septal branch.', source: L + 'anterior-myocardial-infarction-ecg-library/' },
      { name: 'Anterior', ste: 'V2 to V5', recip: 'III and aVF, often small', artery: 'LAD', teach: 'The R waves shrink across the front. ST elevation in aVR as well suggests a blockage high in the LAD, before its first septal branch.', source: L + 'anterior-myocardial-infarction-ecg-library/' },
      { name: 'Lateral', ste: 'I, aVL, V5 and V6', recip: 'III, aVF', artery: 'LCx, or a diagonal branch of the LAD', teach: 'Often subtle. The clue is ST depression in III and aVF: look across to I and aVL for the elevation it mirrors.', source: MI },
      { name: 'Posterior', ste: 'V7 to V9, 0.5 mm or more', recip: 'V1 to V3: ST depression and a tall R', artery: 'LCx or RCA', teach: 'No standard lead faces the back wall, so it shows as a mirror image in V1 to V3. Record V7 to V9: ST elevation there confirms it.', source: MI },
      { name: 'Right ventricular', ste: 'V4R, and often V1', recip: 'aVL, I', artery: 'proximal RCA', teach: 'Goes with about 30 to 50 percent of inferior infarcts. Record right-sided leads (V3R, V4R). The right ventricle depends on its filling: no nitrates, and fluids to restore preload.', source: 'https://europepmc.org/article/PMC/PMC10849376' }
    ],
    steCriteria: 'STEMI: ST elevation at the J point in two or more neighbouring leads. The limit is 1 mm, except in V2 and V3: there it is 1.5 mm for women, 2 mm for men of 40 and over, and 2.5 mm for men under 40. In V4R and in V7 to V9 it is 0.5 mm. These limits hold only without LVH and without left bundle branch block.',
    steSource: 'https://www.ahajournals.org/doi/10.1161/CIR.0000000000000617',
    lbbbNote: 'A new left bundle branch block is no longer proof of a blocked artery by itself. With chest pain or other signs of ischemia, call cardiology at once and apply the modified Sgarbossa criteria. A negative score does not rule out an infarct. The European guideline of 2023 goes by the symptoms: if they strongly suggest ongoing ischemia, it treats the patient like a STEMI, whether the block is new or old.',
    lbbbSource: 'https://en.ecgpedia.org/wiki/LBBB'
  };

  var T = {}; teaching.territories.forEach(function (t) { T[t.name] = t; });
  function territory(name) {
    var t = T[name];
    var mirror = t.recip === 'usually none' ? 'usually no mirror image' : 'mirror image in ' + t.recip;
    return { ischemia: { text: name + ': ST elevation in ' + t.ste + '; ' + mirror + '. ' + t.teach, source: t.source }, artery: { text: name + ' wall: ' + t.artery + '.', source: t.arterySource || t.source } };
  }
  // short hands for marks
  function iv(name, ms, lead) { return { type: 'interval', name: name, lead: lead || 'II', ms: ms }; }
  function beside(lead) { return { type: 'wave', wave: 'ST', leads: [lead], dir: 'up', beside: true }; }
  function wv(wave, leads, dir) { return { type: 'wave', wave: wave, leads: leads, dir: dir || 'up' }; }
  function rr(rate, boxes) { return { say: 'R to R is ' + boxes + ' large boxes: 300 divided by ' + boxes + ' is about ' + rate + '.', marks: [iv('RR', Math.round(60000 / rate))] }; }
  var AXIS_NORMAL = { say: 'I and aVF are both mainly upright, so the axis lies between 0 and +90.', marks: [wv('QRS', ['I', 'aVF'], 'up')] };
  var SINUS = { say: 'An upright P in II before every QRS, at a steady distance.', marks: [wv('P', ['II'], 'up')] };
  function normalIntervals(pr, qrs, qt, qtc) { return { say: 'PR ' + pr + ', QRS ' + qrs + ', QT ' + qt + ' ms; QTc about ' + qtc + '.', marks: [iv('PR', pr), iv('QRS', qrs), iv('QT', qt)] }; }
  var NO_ST = { say: 'The ST segment sits on the baseline in every lead.', marks: [wv('ST', ['II', 'V2', 'V5'], 'none')] };
  var NO_INFARCT = { say: 'No infarct pattern, so there is no artery to name.', marks: [] };

  var cases = [
    {
      id: 'normal', title: 'Routine check, no symptoms',
      given: ['artery'],
      read: {
        rate: 'Normal (60-100)', rhythm: 'Sinus rhythm (60-100)', axis: NORMAL_AXIS, intervals: 'All normal',
        chambers: 'None', ischemia: 'None', artery: 'None',
        impression: 'Normal sinus rhythm at 72, normal axis and intervals, no ST changes. A normal 12-lead ECG.'
      },
      evidence: {
        rate: rr(72, 4.2), rhythm: SINUS, axis: AXIS_NORMAL, intervals: normalIntervals(160, 90, 380, 416),
        chambers: { say: 'P under 2.5 mm in II; R grows step by step from V1 to V4.', marks: [wv('P', ['II'], 'up'), wv('R', ['V1', 'V2', 'V3', 'V4'], 'up')] },
        ischemia: NO_ST, artery: NO_INFARCT
      },
      source: L + 'normal-sinus-rhythm-ecg-library/'
    },
    {
      id: 'anterior', title: 'Chest pain, sweating',
      given: ['rate', 'axis'],
      read: {
        rate: 'Normal (60-100)', rhythm: 'Sinus rhythm (60-100)', axis: NORMAL_AXIS, intervals: 'All normal',
        chambers: 'Poor R-wave progression', ischemia: 'Anterior', artery: 'LAD or its diagonal branch',
        impression: 'Anterior STEMI: ST elevation in V2 to V5 with poor R-wave progression. Culprit: LAD. Activate the cath lab.'
      },
      evidence: {
        rate: rr(95, 3.2), rhythm: SINUS, axis: AXIS_NORMAL, intervals: normalIntervals(160, 90, 340, 428),
        chambers: { say: 'V1 to V3 have no R left, where it should be growing.', marks: [wv('R', ['V1', 'V2', 'V3'], 'up')] },
        ischemia: { say: 'The ST segment stands well above the baseline in V2 to V5.', marks: [wv('ST', ['V2', 'V3', 'V4', 'V5'], 'up')] },
        artery: { say: 'The front wall belongs to the left anterior descending artery.', marks: [wv('ST', ['V2', 'V3', 'V4'], 'up')] }
      },
      notes: territory('Anterior'),
      source: L + 'anterior-myocardial-infarction-ecg-library/'
    },
    {
      id: 'inferior', title: 'Nausea and chest pressure',
      given: ['axis', 'chambers'],
      read: {
        rate: 'Bradycardic (< 60)', rhythm: 'Sinus bradycardia', axis: NORMAL_AXIS, intervals: 'All normal',
        chambers: 'None', ischemia: 'Inferior alone', artery: 'RCA',
        impression: 'Inferior STEMI: ST elevation in II, III and aVF, higher in III than in II, with reciprocal depression in I and aVL. Culprit: RCA. Record a right-sided V4R.'
      },
      evidence: {
        rate: rr(52, 5.8), rhythm: { say: 'An upright P in II before every QRS, but the beats are far apart.', marks: [wv('P', ['II'], 'up'), iv('RR', Math.round(60000 / 52))] },
        axis: AXIS_NORMAL, intervals: normalIntervals(170, 90, 400, 372),
        chambers: { say: 'P waves and voltages are normal.', marks: [wv('P', ['II'], 'up')] },
        ischemia: { say: 'ST is up in II, III and aVF, and down in I and aVL, which look from the opposite side. In V1 it stays under 1 mm.', marks: [wv('ST', ['II', 'III', 'aVF'], 'up'), wv('ST', ['I', 'aVL'], 'down')] },
        artery: { say: 'ST is higher in III than in II, and aVL is depressed: the right coronary artery.', marks: [wv('ST', ['III', 'II'], 'up'), wv('ST', ['aVL'], 'down')] }
      },
      notes: territory('Inferior'),
      source: L + 'inferior-stemi-ecg-library/'
    },
    {
      id: 'lateral', title: 'Left arm ache since this morning',
      given: ['rate', 'axis'],
      read: {
        rate: 'Normal (60-100)', rhythm: 'Sinus rhythm (60-100)', axis: NORMAL_AXIS, intervals: 'All normal',
        chambers: 'None', ischemia: 'Lateral', artery: 'LCx|LAD or its diagonal branch',
        impression: 'Lateral STEMI: ST elevation in I, aVL, V5 and V6 with reciprocal change in III and aVF. Culprit: circumflex, or a diagonal branch of the LAD. Easy to miss.'
      },
      evidence: {
        rate: rr(80, 3.8), rhythm: SINUS, axis: AXIS_NORMAL, intervals: normalIntervals(150, 90, 370, 427),
        chambers: { say: 'P waves are normal and R grows from V1 to V4.', marks: [wv('R', ['V1', 'V2', 'V3', 'V4'], 'up')] },
        ischemia: { say: 'ST is up in I, aVL, V5 and V6, and in V4 next to them. V3 stays under its limit, and the fall in III and aVF points to the side wall.', marks: [wv('ST', ['I', 'aVL', 'V5', 'V6'], 'up'), beside('V4'), wv('ST', ['III', 'aVF'], 'down')] },
        artery: { say: 'The side wall is fed by the circumflex or by a diagonal branch of the LAD. Both answers are right.', marks: [wv('ST', ['I', 'aVL', 'V5', 'V6'], 'up')] }
      },
      notes: territory('Lateral'),
      source: L + 'lateral-stemi-ecg-library/'
    },
    {
      id: 'septal', title: 'Crushing chest pain',
      given: ['rate', 'rhythm', 'axis', 'intervals', 'chambers'],
      read: {
        rate: 'Normal (60-100)', rhythm: 'Sinus rhythm (60-100)', axis: NORMAL_AXIS, intervals: 'All normal',
        chambers: 'None', ischemia: 'Septal', artery: 'LAD or its diagonal branch',
        impression: 'Septal STEMI: ST elevation in V1 and V2. Over 2.5 mm in V1 suggests a blockage high in the LAD. Culprit: LAD.'
      },
      evidence: {
        rate: rr(88, 3.4), rhythm: SINUS, axis: AXIS_NORMAL, intervals: normalIntervals(160, 90, 350, 424),
        chambers: { say: 'P waves and voltages are normal.', marks: [wv('P', ['II'], 'up')] },
        ischemia: { say: 'ST is highest in V1 and V2, still 1.8 mm up in V3, and level by V4.', marks: [wv('ST', ['V1', 'V2'], 'up'), beside('V3')] },
        artery: { say: 'The septum is fed by the septal branches of the LAD.', marks: [wv('ST', ['V1', 'V2'], 'up')] }
      },
      notes: territory('Septal'),
      source: L + 'anterior-myocardial-infarction-ecg-library/'
    },
    {
      id: 'posterior', title: 'Chest tightness at rest',
      given: ['rhythm', 'intervals'],
      read: {
        rate: 'Normal (60-100)', rhythm: 'Sinus rhythm (60-100)', axis: NORMAL_AXIS, intervals: 'All normal',
        chambers: 'Tall R in V1 and V2, axis normal', ischemia: 'Posterior', artery: 'LCx|RCA',
        impression: 'Posterior STEMI: tall R waves and ST depression in V1 to V3, the mirror image of ST elevation on the back wall. A STEMI equivalent. Confirm with V7 to V9. Culprit: circumflex or RCA.'
      },
      evidence: {
        rate: rr(84, 3.6), rhythm: SINUS, axis: AXIS_NORMAL, intervals: normalIntervals(160, 90, 360, 426),
        chambers: { say: 'R is taller than S in V1 and V2, where it should be small.', marks: [wv('R', ['V1', 'V2'], 'up')] },
        ischemia: { say: 'ST is down in V1 to V3 under a tall R and an upright T. Turn the page over and it is an infarct.', marks: [wv('ST', ['V1', 'V2', 'V3'], 'down'), wv('R', ['V1', 'V2'], 'up')] },
        artery: { say: 'The back wall is fed by the circumflex or the right coronary, depending on the person. Both answers are right.', marks: [wv('ST', ['V1', 'V2', 'V3'], 'down')] }
      },
      notes: territory('Posterior'),
      source: L + 'posterior-myocardial-infarction-ecg-library/'
    },
    {
      id: 'rv', title: 'Chest pain, cold and clammy',
      given: ['axis', 'intervals', 'chambers'],
      read: {
        rate: 'Bradycardic (< 60)', rhythm: 'Sinus bradycardia', axis: NORMAL_AXIS, intervals: 'All normal',
        chambers: 'None', ischemia: 'Inferior and right ventricular', artery: 'RCA',
        impression: 'Inferior STEMI with right ventricular involvement: ST elevation in III and aVF, and in V1 more than V2. Confirm with V4R. Culprit: proximal RCA. Fluids, not nitrates.'
      },
      evidence: {
        rate: rr(48, 6.3), rhythm: { say: 'An upright P in II before every QRS, but the beats are far apart.', marks: [wv('P', ['II'], 'up'), iv('RR', Math.round(60000 / 48))] },
        axis: AXIS_NORMAL, intervals: normalIntervals(180, 90, 410, 367),
        chambers: { say: 'P waves and voltages are normal.', marks: [wv('P', ['II'], 'up')] },
        ischemia: { say: 'ST is up in II, III and aVF, and also in V1, which looks at the right ventricle.', marks: [wv('ST', ['II', 'III', 'aVF', 'V1'], 'up'), wv('ST', ['aVL'], 'down')] },
        artery: { say: 'The right ventricle is fed by the right coronary, so the blockage is high up in it.', marks: [wv('ST', ['III', 'V1'], 'up')] }
      },
      notes: territory('Right ventricular'),
      source: L + 'right-ventricular-infarction-ecg-library/'
    },
    {
      id: 'afib-lvh', title: 'Palpitations, high blood pressure',
      given: ['artery'],
      read: {
        rate: 'Tachycardic (> 100)', rhythm: 'Atrial fibrillation', axis: 'Left axis deviation', intervals: 'No PR to measure, QRS and QTc normal',
        chambers: 'LVH', ischemia: 'None', artery: 'None',
        impression: 'Atrial fibrillation with a rapid ventricular response (about 130), left axis deviation, and LVH by voltage (S in V1 plus R in V5 over 35 mm). No ST changes. Rate control and anticoagulation assessment.'
      },
      evidence: {
        rate: { say: 'The beats are uneven, so count them. Lead II at the bottom runs for ten seconds and holds 21 QRS complexes. 21 times 6 is 126: about 130 a minute.', marks: [{ type: 'count' }] },
        rhythm: { say: 'No P waves, a trembling baseline, and no two gaps between beats the same.', marks: [wv('baseline', ['V1', 'II'], 'none')] },
        axis: { say: 'I is up, aVF is down and II is down as well.', marks: [wv('QRS', ['I'], 'up'), wv('QRS', ['aVF', 'II'], 'down')] },
        intervals: { say: 'QRS 90 ms; QT 290 ms at this rate gives a QTc near 427. There is no P, so no PR.', marks: [iv('QRS', 90), iv('QT', 290)] },
        chambers: { say: 'The S in V1 and the R in V5 add up to more than 35 mm.', marks: [wv('S', ['V1'], 'down'), wv('R', ['V5'], 'up')] },
        ischemia: NO_ST, artery: NO_INFARCT
      },
      source: L + 'atrial-fibrillation-ecg-library/'
    },
    {
      id: 'aflutter-rvh', title: 'Short of breath',
      given: ['ischemia', 'artery'],
      read: {
        rate: 'Tachycardic (> 100)', rhythm: 'Atrial flutter', axis: 'Right axis deviation', intervals: 'No PR to measure, QRS and QTc normal',
        chambers: 'RVH', ischemia: 'None', artery: 'None',
        impression: 'Atrial flutter with 2:1 conduction (ventricular rate about 150), right axis deviation, and RVH (dominant R in V1). Look for underlying lung or right-heart disease.'
      },
      evidence: {
        rate: rr(150, 2),
        rhythm: { say: 'A sawtooth in II, III and aVF, two waves for every QRS. A regular rate of 150 should always raise flutter.', marks: [wv('F', ['II', 'III', 'aVF'], 'down')] },
        axis: { say: 'I is down and aVF is up.', marks: [wv('QRS', ['I'], 'down'), wv('QRS', ['aVF'], 'up')] },
        intervals: { say: 'QRS 90 ms; QT 270 ms at this rate gives a QTc near 427. Flutter waves are not P waves, so there is no PR.', marks: [iv('QRS', 90), iv('QT', 270)] },
        chambers: { say: 'The R in V1 is taller than the S, and V6 has a deep S.', marks: [wv('R', ['V1'], 'up'), wv('S', ['V6'], 'down')] },
        ischemia: { say: 'The flutter waves move the baseline; no lead has a true ST shift.', marks: [] }, artery: NO_INFARCT
      },
      source: L + 'atrial-flutter-ecg-library/'
    },
    {
      id: 'vt', title: 'Near collapse',
      given: ['chambers'],
      read: {
        rate: 'Tachycardic (> 100)', rhythm: 'Ventricular', axis: 'Extreme', intervals: 'QRS wide',
        chambers: 'Not judged in this rhythm', ischemia: 'Expected with the wide QRS', artery: 'None',
        impression: 'Monomorphic ventricular tachycardia: a wide, regular tachycardia at about 180 with an extreme (northwest) axis. P waves, where you can pick them out, march at their own rate. Treat as VT until proven otherwise; assess hemodynamic stability.'
      },
      evidence: {
        rate: rr(180, 1.7),
        rhythm: { say: 'Wide, regular and fast. Small P waves run at their own slower rate and never lock to the QRS.', marks: [wv('QRS', ['II', 'V1'], 'none'), wv('P', ['II'], 'up')] },
        axis: { say: 'I and aVF are both down.', marks: [wv('QRS', ['I', 'aVF'], 'down')] },
        intervals: { say: 'QRS 160 ms: four small boxes, when three is the limit.', marks: [iv('QRS', 160)] },
        chambers: { say: 'R waves and voltages only mean something when the beat comes down the normal path.', marks: [] },
        ischemia: { say: 'The T waves point away from the wide QRS: down in V1, where the QRS is up, and up in V6, where it is down. That comes with the rhythm; repeat the ECG once it is over.', marks: [wv('T', ['V1'], 'down'), wv('T', ['V6'], 'up')] },
        artery: NO_INFARCT
      },
      source: L + 'ventricular-tachycardia-monomorphic-ecg-library/'
    },
    {
      id: 'junctional', title: 'Light-headed',
      given: ['axis', 'chambers', 'artery'],
      read: {
        rate: 'Bradycardic (< 60)', rhythm: 'Junctional', axis: NORMAL_AXIS, intervals: 'No PR to measure, QRS and QTc normal',
        chambers: 'None', ischemia: 'None', artery: 'None',
        impression: 'Junctional escape rhythm at about 45: narrow QRS with no P waves before it. Consider sinus node dysfunction or high-grade AV block; correlate with symptoms and medications.'
      },
      evidence: {
        rate: rr(45, 6.7),
        rhythm: { say: 'Narrow and regular, with a flat line where the P should be.', marks: [wv('baseline', ['II', 'V1'], 'none'), wv('QRS', ['II'], 'up')] },
        axis: AXIS_NORMAL,
        intervals: { say: 'QRS 90 and QT 430 ms; QTc about 372. There is no P, so no PR.', marks: [iv('QRS', 90), iv('QT', 430)] },
        chambers: { say: 'There is no P to judge; the R waves and voltages are normal.', marks: [wv('R', ['V1', 'V2', 'V3', 'V4'], 'up')] },
        ischemia: NO_ST, artery: NO_INFARCT
      },
      source: L + 'junctional-escape-rhythm-ecg-library/'
    },
    {
      id: 'avblock1-rae', title: 'Before a planned operation',
      given: ['axis', 'artery'],
      read: {
        rate: 'Normal (60-100)', rhythm: 'Sinus rhythm (60-100)', axis: NORMAL_AXIS, intervals: 'PR prolonged',
        chambers: 'Right atrial enlargement', ischemia: 'None', artery: 'None',
        impression: 'Sinus rhythm with first-degree AV block (PR about 260 ms) and right atrial enlargement (tall, peaked P waves in II). No ischemia. The long PR is usually benign on its own.'
      },
      evidence: {
        rate: rr(75, 4), rhythm: { say: 'Every P is followed by a QRS, always after the same long gap.', marks: [wv('P', ['II'], 'up')] }, axis: AXIS_NORMAL,
        intervals: { say: 'PR 260 ms: six and a half small boxes, when five is the limit.', marks: [iv('PR', 260)] },
        chambers: { say: 'The P in II is peaked and over 2.5 mm tall.', marks: [wv('P', ['II'], 'up')] },
        ischemia: NO_ST, artery: NO_INFARCT
      },
      notes: { intervals: { text: 'A PR over 200 ms with no dropped beats is first-degree block. On its own it is benign and needs no treatment.', source: L + 'first-degree-heart-block-ecg-library/' } },
      source: L + 'first-degree-heart-block-ecg-library/'
    },
    {
      id: 'lbbb', title: 'Breathless on the stairs',
      given: ['rate', 'rhythm', 'chambers'],
      read: {
        rate: 'Normal (60-100)', rhythm: 'Sinus rhythm (60-100)', axis: 'Normal, leaning left (aVF down, II up)', intervals: 'QRS wide',
        chambers: 'Deep S in V1 to V3, not read as LVH', ischemia: 'Expected with the wide QRS', artery: 'None',
        impression: 'Sinus rhythm with left bundle branch block (QRS about 150 ms): deep S in V1, broad notched R in I, aVL, V5 and V6, and ST and T pointing the other way, as they should. A new LBBB is not proof of a STEMI. With chest pain or other signs of ischemia, call cardiology at once, compare old ECGs and apply the modified Sgarbossa criteria. On this trace they are negative, which does not rule out an infarct.'
      },
      evidence: {
        rate: rr(78, 3.8), rhythm: SINUS,
        axis: { say: 'I is up, aVF is down, and II is still up: normal, leaning left.', marks: [wv('QRS', ['I', 'II'], 'up'), wv('QRS', ['aVF'], 'down')] },
        intervals: { say: 'QRS 150 ms: nearly four small boxes, when three is the limit.', marks: [iv('QRS', 150)] },
        chambers: { say: 'Deep S waves in V1 to V3 and tall R waves in V5 and V6 come from the block here, so they are not read as hypertrophy.', marks: [wv('S', ['V1', 'V2', 'V3'], 'down')] },
        ischemia: { say: 'ST goes up where the QRS goes down (V1 to V3) and down where it goes up (V5, V6). That is expected. ST that moves the same way as the QRS would be the warning.', marks: [wv('ST', ['V1', 'V2', 'V3'], 'up'), wv('ST', ['V5', 'V6'], 'down')] },
        artery: NO_INFARCT
      },
      notes: { ischemia: { text: teaching.lbbbNote, source: teaching.lbbbSource } },
      source: L + 'left-bundle-branch-block-lbbb-ecg-library/'
    },
    {
      id: 'longqt', title: 'Fainted, on a new medicine',
      given: ['rhythm', 'artery'],
      read: {
        rate: 'Normal (60-100)', rhythm: 'Sinus rhythm (60-100)', axis: 'Normal, leaning left (aVF down, II up)', intervals: 'QTc prolonged',
        chambers: 'None', ischemia: 'None', artery: 'None',
        impression: 'Sinus rhythm with a long QT (480 ms at 70 a minute, QTc about 520). High risk of torsades: review QT-prolonging drugs and correct potassium, magnesium and calcium.'
      },
      evidence: {
        rate: rr(70, 4.3), rhythm: SINUS,
        axis: { say: 'I is up, aVF is down, and II is still up: normal, leaning left.', marks: [wv('QRS', ['I', 'II'], 'up'), wv('QRS', ['aVF'], 'down')] },
        intervals: { say: 'QT 480 ms: the T ends past the halfway point between two beats. QTc is about 520.', marks: [iv('QT', 480), iv('RR', Math.round(60000 / 70))] },
        chambers: { say: 'P waves are normal and R grows from V1 to V4.', marks: [wv('R', ['V1', 'V2', 'V3', 'V4'], 'up')] },
        ischemia: NO_ST, artery: NO_INFARCT
      },
      notes: { intervals: { text: 'Prolonged is over 440 ms in men and 460 ms in women. Over 500 ms the risk of torsades rises.', source: L + 'qt-interval-ecg-library/' } },
      source: L + 'qt-interval-ecg-library/'
    }
  ];

  // the steps a quiz asks for one case, in order (the impression is written, never scored)
  function asked(c) { return algorithm.filter(function (s) { return s.options && (c.given || []).indexOf(s.id) < 0; }).map(function (s) { return s.id; }); }

  // what stands on the page, already read, while a quiz asks this step: only the given steps that come before it in the order.
  // A given step further on ("Culprit artery: None") would answer a question still to come, so it shows up when the read reaches it.
  function printed(c, step) { var ids = algorithm.map(function (s) { return s.id; }); return (c.given || []).filter(function (g) { return ids.indexOf(g) < ids.indexOf(step); }); }

  window.ECG_READS = { algorithm: algorithm, teaching: teaching, cases: cases, asked: asked, printed: printed };
})();
