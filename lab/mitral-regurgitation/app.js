// Lesson 43: Mitral regurgitation. The kit (/lab/kit/kit.js) runs the page; /lab/kit/valves.js holds the heart, the
// tracings and the two tabs this lesson shares with Lessons 44 and 45; this file holds the lesson's own pictures.
//
// Expected behaviour (lab-check and lab-walk are its tests; the beat's are tools/lab-leftbeat-test.mjs):
//   - Every picture is one moment, or one whole beat, of the shared left-heart model: the leaflets, the jet, the
//     chamber sizes, the pressures and the murmur are all read off the same numbers.
//   - The jet always passes between the leaflets as drawn: over a flail posterior leaflet it runs to the far side of
//     the atrium; between tethered leaflets it runs up the middle.
//   - Each change starts from the heart before it (dashed), names what moved in blue, and lists the directions below.
//   - The leak's size and the scenarios come from clinical-values.json. No reference value lives in this file.
import { lesson } from '/lab/kit/kit.js';
import { valveTabs, heart, closeUp, graph, sound, phaseBracket, mitralShut, volumes, blocks, tag, plate, blueArrow, still, beating, changing, scen, sweep, leftBeat, way, mL, fade, text, f, leader, artGhost, P } from '/lab/kit/valves.js';

const beatOf = x => leftBeat(scen(x));
const r0 = x => Math.round(x);
const HIGH = { max: 44, ticks: [0, 20, 40] };              // the scale a sudden leak's pressure in the atrium needs
const SQUEEZE = 0.2;                                    // the moment most pictures stop at: the middle of the squeeze
const rowsFor = (b, g, more = []) => [
  ['Forward each beat', way(b.values.forward, g.values.forward), mL(b.values.forward, g.values.forward)],
  ['Back to the atrium each beat', way(b.values.leakM, g.values.leakM), mL(b.values.leakM, g.values.leakM)], ...more];
const ATRIUM = (b, g) => ['Peak atrial pressure', way(b.values.laPeak, g.values.laPeak), `${r0(b.values.laPeak)} mmHg in this model`];

/* ---------- The healthy valve ---------- */
function partsStill() {
  const h = heart(beatOf({}), 0.7, { x: 14, y: 8, s: 1.52, key: 'parts', state: { inflow: 0, mitral: 0.55 } }), a = h.at, X = 322;
  let s = h.svg;
  s += tag('left atrium', X, 62, h.pic([176, 100]), { part: 'atrium' }) + tag(['mitral valve', '(two leaflets)'], X, 200, a['mitral-posterior'], { part: 'mitral' });
  s += tag(['chordae', 'tendineae'], X, 262, a.chordae, { part: 'chordae' }) + tag(['papillary', 'muscle'], X, 322, a.papillary, { part: 'papillary' });
  s += tag('left ventricle', X, 376, h.blood(), { part: 'ventricle' }) + text(20, 392, 'aorta', 'xs muted', 'start') + leader([42, 374], h.pic([75, 82]), { elbow: false });
  return { s, h: 400 };
}
function squeezeBeat(phi) {
  const b = beatOf({}), c = closeUp(b, phi, { h: 214, key: 'sq', s: 2.35 });
  const g = graph(b, { y: 258, h: 118, now: phi, id: 'sq' });
  const word = mitralShut(b, phi) ? 'shut: nothing gets back' : 'open: the ventricle fills';
  return { s: c.svg + plate(word, 240, 202) + g.svg, h: g.bottom, beat: b };
}
function pushStill() {
  const b = beatOf({}), g = graph(b, { y: 44, h: 268, id: 'push' }), t = 0.19 * b.T, m = b.at(t), x = g.X(t);
  let s = g.svg + `<g data-part="push">${blueArrow([x, g.Y(m.la) - 8], [x, g.Y(m.lv) + 4])}${blueArrow([x, g.Y(m.lv) + 8], [x, g.Y(m.la) - 4])}</g>`;
  s += plate(`${r0(m.lv) - r0(m.la)} mmHg`, x, 184, 'sm b blue') + plate('of push', x, 210, 'xs blue');
  s += text(g.X(0.62 * b.T), 214, 'valve open:', 'xs muted') + text(g.X(0.62 * b.T), 236, 'almost level', 'xs muted') + leader([g.X(0.62 * b.T), 244], [g.X(0.62 * b.T), g.Y(b.at(0.62 * b.T).la) - 6], { elbow: false });
  return { s, h: g.bottom };
}

/* ---------- The leak ---------- */
function leakBeat(phi, t) {
  const b = beatOf('leak'), c = closeUp(b, SQUEEZE, { h: 330, s: 2.62, key: 'leak', drift: t * 2, shift: [6, -6] });
  let s = c.svg + plate('left atrium', 372, 54) + plate('left ventricle', 392, 312) + plate('aorta', 48, 60);
  const j = c.pic([144, 107]);
  s += `<g data-part="jet">${leader([j[0] - 18, j[1] - 5], [c.at['mitral-gap'][0] - 7, c.at['mitral-gap'][1] - 22], { elbow: false, col: P.ui.ink })}${plate('the jet', j[0] + 14, j[1])}</g>`;
  return { s: s + text(240, 354, 'the squeeze: blood leaves both ways', 'sm b'), h: 366 };
}
function murmurBeat(phi) {
  const b = beatOf('leak'), c = closeUp(b, phi, { h: 206, key: 'mur', s: 2.2 });
  const snd = sound(b, { y: 268, amp: 30, kind: 'mitralLeak', now: phi }), X = snd.X, y = 312;
  return { s: c.svg + snd.svg + phaseBracket(b, X, 466, y, { cls: 'xs b', parts: ['murmur', 'diastole'] }), h: 344, beat: b };
}
function waveBeat(phi) {
  const b = beatOf('sudden'), n = leftBeat({}), c = closeUp(b, phi, { h: 150, key: 'wave', s: 1.95, focus: 'inflow', shift: [0, 22] });
  const g = graph(b, { y: 194, h: 178, ...HIGH, keys: ['lv', 'la'], ghost: n, ghostKeys: ['la'], now: phi, id: 'wave', note: 'dashed: normal' });
  let pk = { la: 0 }; for (let i = 10; i < 55; i++) { const m = b.at(i / 100 * b.T); if (m.la > pk.la) pk = m; }
  const x = g.X(pk.t), y = g.Y(pk.la);
  return { s: c.svg + g.svg + `<g data-part="vwave">${plate('v wave', x - 74, y - 6, 'sm b amber')}</g>`, h: g.bottom, beat: b };
}

/* ---------- Counting the blood ---------- */
function splitStill() {
  // the model's own volumes, so this count is the one the later steps and Explore freely give for the same heart
  const b = beatOf('leak'), h = heart(b, SQUEEZE, { x: 6, y: 40, s: 1.24, key: 'split' }), all = r0(b.values.stroke), on = r0(b.values.forward), back = r0(b.values.leakM);
  let s = text(16, 24, `one squeeze: ${all} mL leaves the ventricle`, 'sm b', 'start') + h.svg;
  s += blocks(284, 60, on / 10, `${on} mL forward`, 'to the aorta', 'forward') + blocks(284, 226, back / 10, `${back} mL back`, 'to the atrium', 'back', 0.5);
  s += `<g data-part="fraction">${text(284, 338, `${back} of ${all}: about ${r0(b.values.fracM)}%`, 'sm b', 'start')}</g>`;
  return { s, h: 352 };
}
function returnBeat(phi) {
  const b = beatOf('leak'), n = leftBeat({}), h = heart(b, phi, { x: 8, y: 4, s: 1.02, key: 'ret', turns: 6 });
  const g = graph(b, { y: 284, h: 94, max: 200, ticks: [0, 100, 200], keys: ['v'], unit: 'mL', ghost: n, now: phi, id: 'ret', note: 'dashed: normal' });
  let s = h.svg + volumes([
    { words: 'from the lungs', now: b.values.forward, part: 'lungs' },
    { words: 'plus blood that leaked back', now: b.values.leakM, back: true, part: 'back' },
    { words: 'normal filling, to compare', now: 0, was: n.values.forward },
  ], { x: 238, y: 60, w: 226, max: 100, gap: 58 });
  return { s: s + text(238, 26, 'what fills the ventricle', 'sm b', 'start') + g.svg, h: g.bottom, beat: b };
}
function efStill() {
  const n = leftBeat({}), b = beatOf('leak'), k = 300 / 190;
  const row = (beat, y, title, key) => {
    const v = beat.values, h = heart(beat, 0.33, { x: 8, y, s: 0.66, key, state: { outflow: 0, mitralBack: 0 } }), x = 156, yy = y + 62, w1 = v.esv * k, w2 = v.leakM * k, w3 = v.forward * k;
    const box = (a, w, fill, op) => `<rect x="${f(a)}" y="${yy}" width="${f(Math.max(0, w - 2))}" height="30" rx="3" fill="${fill}" fill-opacity="${op}"/>`;
    let s = h.svg + text(x, y + 22, title, 'sm b', 'start') + box(x, w1, P.ui.ghost, 0.45) + (w2 > 2 ? `<g data-part="back">${box(x + w1, w2, P.oxy.base, 0.5)}</g>` : '') + `<g data-part="forward">${box(x + w1 + w2, w3, P.oxy.base, 1)}</g>`;
    s += text(x + w1 / 2, yy + 52, 'stays', 'xs muted') + (w2 > 2 ? text(x + w1 + w2 / 2, yy + 52, 'back', 'xs') : '') + text(x + w1 + w2 + w3 / 2, yy + 52, 'forward', 'xs');
    s += `<g data-part="ef"><path d="M${f(x + w1)} ${yy - 6} v-6 H${f(x + w1 + w2 + w3 - 2)} v6" fill="none" stroke="${P.ui.ink}" stroke-width="1.5"/>${text(x + w1 + (w2 + w3) / 2, yy - 18, `ejected: ${r0(v.ef)}%`, 'sm b')}</g>`;
    return s;
  };
  return { s: row(n, 6, 'normal valve', 'efn') + row(b, 186, 'leaking valve', 'efb'), h: 350 };
}
function remodelChange(e, w) {
  const b = sweep(scen('sudden'), scen('late'))(e), g = beatOf('sudden'), phi = 0.0, h = heart(b, phi, { x: 96, y: 6, s: 1.42, key: 'rem', state: { mitralBack: 0, inflow: 0 } });
  const g0 = heart(g, phi, { x: 96, y: 6, s: 1.42, key: 'rem0' });
  let s = h.svg + artGhost(g0.outline(g.at(0).v)) + artGhost(g0.atrium(g.at(0).v, 0));
  s += `<g ${fade(w)}><g data-part="atrium">${text(330, 26, 'atrium stretches', 'sm b blue', 'start')}${blueArrow(h.pic([190, 88]), h.pic([214, 82]))}</g><g data-part="ventricle">${text(338, 222, 'ventricle', 'sm b blue', 'start')}${text(338, 246, 'widens and', 'sm b blue', 'start')}${text(338, 270, 'adds muscle', 'sm b blue', 'start')}${blueArrow(h.pic([176, 172]), h.pic([200, 166]))}</g></g>`;
  s += text(240, 366, 'full, just before the squeeze (dashed: when the leak began)', 'xs muted');
  return { s, h: 378, head: 'Compared with when the leak began', rows: [['Ventricle when full', way(b.values.edv, g.values.edv), 'larger'], ['Atrium', b.set.laRemodel > 0.05 ? 'up' : 'same', 'larger'], ['Peak atrial pressure', way(b.values.laPeak, g.values.laPeak), 'the larger atrium gives more']] };
}

/* ---------- What changes it ---------- */
function primaryChange(e, w, t) {
  const b = sweep(scen({}), scen('sudden'))(e), n = leftBeat({}), c = closeUp(b, SQUEEZE, { h: 226, s: 2.4, key: 'pri', how: 'flail', drift: t * 3, shift: [-10, 14] });
  const g = graph(b, { y: 268, h: 100, ...HIGH, keys: ['la'], ghost: n, id: 'pri', note: 'dashed: normal' });
  let s = c.svg + `<g ${fade(w)}>${plate('leaflet flips back', 366, 202, 'sm b blue')}${blueArrow([366, 180], [c.at['mitral-posterior'][0] + 8, c.at['mitral-posterior'][1] + 6])}${text(468, 24, 'jet, to the far side', 'sm b blue', 'end')}${leader([318, 18], c.pic([130, 88]), { elbow: false, col: P.ui.blue })}</g>`;
  return { s: s + g.svg, h: g.bottom, rows: rowsFor(b, n, [ATRIUM(b, n)]) };
}
function secondaryChange(e, w, t) {
  const b = sweep(scen({}), scen('secondary'))(e), n = leftBeat({}), h = heart(b, SQUEEZE, { x: 80, y: 6, s: 1.42, key: 'sec', how: 'tethered', drift: t * 3 }), g0 = heart(n, SQUEEZE, { x: 80, y: 6, s: 1.42, key: 'sec0' });
  let s = h.svg + artGhost(g0.outline(n.at(SQUEEZE * n.T).v));
  s += `<g ${fade(w)}><g data-part="stretch">${text(330, 236, 'the ventricle', 'sm b blue', 'start')}${text(330, 260, 'stretches', 'sm b blue', 'start')}${blueArrow(h.pic([174, 176]), h.pic([200, 172]))}</g>`;
  s += `<g data-part="tether">${text(12, 288, 'leaflets', 'sm b blue', 'start')}${text(12, 312, 'held down', 'sm b blue', 'start')}${leader([88, 282], h.at['mitral-gap'], { elbow: false, col: P.ui.blue })}</g></g>`;
  s += text(240, 366, 'middle of the squeeze (dashed: a normal ventricle)', 'xs muted');
  return { s, h: 378, rows: [['Ventricle size', way(b.values.esv, n.values.esv), 'stretched'], ...rowsFor(b, n)] };
}
// The arteries change; the leak stays the same size.
function loadChange(to, words, key) {
  return (e, w, t) => {
    const b = sweep(scen('leak'), scen(to))(e), n = beatOf('leak'), h = heart(b, SQUEEZE, { x: 8, y: 4, s: 1.05, key, drift: t * 3 });
    const g = graph(b, { y: 286, h: 92, max: 180, ticks: [0, 80, 160], ghost: n, ghostKeys: ['ao'], id: key });
    let s = h.svg + volumes([
      { words: 'forward, to the aorta', now: b.values.forward, was: n.values.forward, part: 'forward', delta: words[1] },
      { words: 'back, to the atrium', now: b.values.leakM, was: n.values.leakM, back: true, part: 'back', delta: words[2] },
    ], { x: 244, y: 78, w: 170, max: 85, gap: 66, op: w });
    s += `<g ${fade(w)}>${text(244, 34, words[0], 'sm b blue', 'start')}</g>`;
    return { s: s + g.svg, h: g.bottom, head: 'Compared with before', rows: rowsFor(b, n, [['Pressure in the aorta', way(b.values.map, n.values.map), 'average']]) };
  };
}
function acuteChange(e, w, t) {
  const b = sweep(scen({}), scen('sudden'))(e), n = leftBeat({}), h = heart(b, 0.3, { x: 8, y: 4, s: 1.05, key: 'acu', drift: t * 3 });
  const g = graph(b, { y: 286, h: 92, ...HIGH, keys: ['la'], ghost: n, id: 'acu', note: 'dashed: normal' });
  let s = h.svg + `<g ${fade(w)}><g data-part="atrium">${text(268, 34, 'atrium: same size,', 'sm b blue', 'start')}${text(268, 58, 'far more pressure', 'sm b blue', 'start')}</g><g data-part="lungs">${text(268, 142, 'backs up into', 'sm b blue', 'start')}${text(268, 166, 'the lungs', 'sm b blue', 'start')}${blueArrow([226, 96], [260, 96])}</g><g data-part="forward">${text(268, 214, 'less goes forward', 'sm b blue', 'start')}</g></g>`;
  return { s: s + g.svg, h: g.bottom, rows: rowsFor(b, n, [ATRIUM(b, n), ['Pressure in the lung veins', way(b.values.lung, n.values.lung), `near ${r0(b.values.lung)} mmHg in this model, on average`]]) };
}

const BEFORE = 'filling ends';                          // what the player says until the squeeze shuts the mitral valve
const scenes = {
  parts: still('The left heart cut open. The left atrium, fed by two veins, sits above the thick-walled left ventricle. Between them the mitral valve hangs half open: two leaflets, tied by thin chordae tendineae to papillary muscles that grow from the ventricle\'s wall. The aorta leaves beside it.', partsStill),
  squeeze: beating('The mitral valve enlarged, through one beat. The leaflets hang open while the ventricle fills, then swing together and meet as it squeezes, held by taut cords. Below, pressures: the ventricle\'s rises past the atrium\'s as the valve shuts, and a blue line marks the moment shown.', squeezeBeat, { before: BEFORE, rest: 0.32 }),
  push: still('Pressures through one beat. In the middle of systole the left ventricle and the aorta are high and the left atrium low; a blue double arrow marks the gap between ventricle and atrium. In diastole, with the mitral valve open, the two lie almost level.', pushStill),
  leak: { ...beating('The mitral valve enlarged in the middle of the squeeze. The two leaflets stop short of each other, and a white jet of blood shoots up through the gap from the left ventricle into the left atrium, curls along its roof and breaks into swirls. Blood also streams out to the aorta.', leakBeat, { rest: 0.3, duration: 3600 }) },
  murmur: beating('A leaking mitral valve enlarged, through one beat, with the sound a stethoscope hears below. An amber murmur starts with the first heart sound, runs right through systole and ends just after the second. Diastole is quiet.', murmurBeat, { before: BEFORE, rest: 0.34 }),
  vwave: beating('Pressures through one beat with a leaking mitral valve. The atrium\'s amber line climbs through systole to a tall peak just as it ends, the v wave, far above the dashed line of a normal atrium, then drops as the valve opens. Above, the left atrium receives the jet.', waveBeat, { before: BEFORE, rest: 0.42 }),
  split: still('The left heart in mid-squeeze with a jet running back into the atrium. Beside it, eleven blocks of 10 mL: seven go forward to the aorta, 70 mL, and four go back to the atrium, 40 mL. The regurgitant fraction is 40 of 110, about 36 percent.', splitStill),
  back: beating('The left heart filling. Bars show what fills the ventricle: blood from the lungs, plus the blood that leaked back on the last beat, together far more than a normal filling. Below, the volume of blood in the ventricle through the beat rises higher than the dashed normal line.', returnBeat, { before: BEFORE, rest: 0.66 }),
  ef: still('Two bars, each a full ventricle divided up. Normal valve: part stays and the rest goes forward. Leaking valve: a smaller share stays, a large share goes back and the rest goes forward. The bracket marked ejected covers both back and forward, so its percentage is higher with the leak.', efStill),
  remodel: changing('The left heart, full, as years pass with a leak. The left atrium grows, and the left ventricle widens past the dashed outline of its first size while its wall keeps its thickness by adding muscle.', remodelChange, { stages: [[0, 'the leak begins'], [0.1, 'years pass'], [0.8, 'both chambers larger']] }),
  primary: changing('The mitral valve enlarged in mid-squeeze. The posterior leaflet, its cords torn, turns over into the atrium, and a jet runs through the gap and across to the far side. Below, pressure in the atrium climbs above the dashed normal line.', primaryChange, { stages: [[0, 'sealed'], [0.1, 'a cord tears'], [0.8, 'the leaflet flips back']] }),
  secondary: changing('The left heart in mid-squeeze. The left ventricle stretches past a dashed outline of its normal size, the papillary muscles move outward and down, and their cords hold the two healthy leaflets apart. A jet runs up through the middle of the gap.', secondaryChange, { stages: [[0, 'normal'], [0.1, 'the ventricle stretches'], [0.8, 'the leaflets cannot meet']] }),
  vasodilation: changing('The leaking left heart as the arteries widen. The forward bar grows past its dashed starting outline and the backward bar shrinks. Below, pressure in the aorta falls below its dashed starting line.', loadChange('relaxed', ['arteries widen', '↑ more', '↓ less'], 'vas'), { stages: [[0, 'leaking'], [0.1, 'arteries widen'], [0.8, 'more goes forward']] }),
  afterload: changing('The leaking left heart as the arteries tighten. The forward bar shrinks inside its dashed starting outline and the backward bar grows. Below, pressure in the aorta rises above its dashed starting line.', loadChange('tight', ['arteries tighten', '↓ less', '↑ more'], 'aft'), { stages: [[0, 'leaking'], [0.1, 'arteries tighten'], [0.8, 'more goes back']] }),
  acute: changing('The left heart as the mitral valve suddenly starts to leak. The atrium stays the same size while a jet fills it; below, its pressure climbs to several times the dashed normal line. Blue words say the pressure backs up into the lungs and less blood goes forward.', acuteChange, { stages: [[0, 'sealed'], [0.1, 'the valve gives way'], [0.8, 'atrial pressure leaps']] }),
};

function tabPicture(b, n, phi) {
  const v = b.values, h = heart(b, phi, { x: 8, y: 4, s: 1.05, key: 'tab' }), g = graph(b, { y: 286, h: 92, max: 180, ticks: [0, 80, 160], ghost: n, now: phi, id: 'tab' });
  const s = h.svg + volumes([{ words: 'forward, to the aorta', now: v.forward, was: n.values.forward }, { words: 'back, to the atrium', now: v.leakM, back: true }], { x: 244, y: 60, w: 220, max: 110, gap: 62 }) + text(244, 206, 'dashed: a normal valve', 'xs muted', 'start') + g.svg;
  return { s, h: g.bottom, label: `The left heart of the teaching model at one moment of the beat, ${v.leakM > 1 ? 'with a leaking mitral valve' : 'with a sealed mitral valve'}. Bars compare blood sent forward and back with a normal valve; below, pressures in the aorta, left ventricle and left atrium over a dashed normal beat.` };
}
const results = b => { const v = b.values; return [
  ['Leaves the ventricle', `${r0(v.stroke)} mL a beat`], ['Goes forward', `${r0(v.forward)} mL`], ['Goes back', `${r0(v.leakM)} mL`], ['Regurgitant fraction', `${r0(v.fracM)}%`], ['Ejection fraction', `${r0(v.ef)}%`],
  ['Ventricle, full', `${r0(v.edv)} mL`], ['Peak atrial pressure', `${r0(v.laPeak)} mmHg`], ['Lung veins, average', `${r0(v.lung)} mmHg`], ['Aorta', `${r0(v.sys)}/${r0(v.dia)} mmHg`], ['Output', `${v.output.toFixed(1)} L/min`]]; };
lesson({ scenes, ...valveTabs({ picture: tabPicture, results, moment: SQUEEZE, needs: ['leak', 'sudden', 'late', 'secondary', 'relaxed', 'tight'] }) });
