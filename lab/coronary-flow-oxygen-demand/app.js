import { lesson } from '/lab/kit/kit.js';
import { svg, text, C, lerp, esc } from '/lab/kit/draw.js';
import { heartIcon } from '/lab/kit/art/heart.js';

const $ = s => document.querySelector(s);
const changes = {
  nitrates: ['Filling and tension fall', 0.62, 'preload'],
  beta: ['Rate and strength fall', 0.60, 'strength'],
  dhp: ['Arteries widen', 1.35, 'coronary'],
  nondhp: ['Rate and strength fall', 0.60, 'strength'],
  fast: ['Relaxation time falls', 0.53, 'diastole'],
  oxygen: ['Oxygen carried falls', 0.55, 'coronary'],
};
const topics = {
  supply: ['Coronary blood', 'reaches heart muscle', 'coronary'],
  cycle: ['Squeeze', 'then relaxation', 'diastole'],
  compression: ['Squeeze presses', 'small vessels', 'coronary'],
  diastole: ['Relaxation releases', 'small vessels', 'diastole'],
  delivery: ['Blood flow brings', 'oxygen to muscle', 'coronary'],
  demand: ['Working muscle', 'needs oxygen', 'demand'],
  rate: ['More beats', 'more work', 'demand'],
  tension: ['More filling', 'more wall tension', 'preload'],
  strength: ['Stronger squeeze', 'more oxygen needed', 'strength'],
  balance: ['Delivery must meet', 'muscle demand', 'demand'],
};
let cv;
function picture(kind, t = 1, rate = cv.modelBaseline.rate) {
  const baseline = cv.modelBaseline;
  const normalSeconds = Math.max(0, 60 / baseline.rate - baseline.squeezeSeconds);
  const change = changes[kind];
  const [line1, line2, part] = topics[kind] || (kind === 'rateview' ? ['Heart rate', 'Relaxation time', 'diastole'] : [change[0], 'Compared with normal', change[2]]);
  if (kind === 'fast') rate = lerp(baseline.rate, cv.states.find(s => s.id === 'fast').model.rate, t);
  const label = (x, y, value) => text(x, y, value, 'xs', 'start');
  const ghost = content => `<g class="ghost" data-ghost="normal" opacity=".55" stroke="${C.ghost}" fill="none" stroke-width="3" stroke-dasharray="6 4">${content}</g>`;
  const vessel = (y, width, color = C.blue) => `<path d="M45 ${y} H355" stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="round"/><path d="M75 ${y} h35 m35 0 h35 m35 0 h35" stroke="white" stroke-width="2" stroke-dasharray="8 6"/>`;
  let drawing = '';
  if (kind === 'cycle') {
    drawing = `${label(30,75,'1 · Squeeze')}${label(225,75,'2 · Relaxation')}<rect x="25" y="90" width="175" height="105" rx="30" fill="#ead9d0" stroke="${C.rule}" stroke-width="2"/><rect x="220" y="90" width="175" height="105" rx="30" fill="#ead9d0" stroke="${C.rule}" stroke-width="2"/><path d="M40 142 H185" stroke="${C.blue}" stroke-width="8"/><path d="M235 142 H380" stroke="${C.blue}" stroke-width="25"/><path d="M112 100 v25 m0 59 v-25 M106 117 l6 8 6 -8 M106 167 l6 -8 6 8" fill="none" stroke="#973f35" stroke-width="3"/>${label(30,225,'Vessel compressed')}${label(225,225,'Vessel opens; flow returns')}`;
  } else if (['compression','diastole','supply'].includes(kind)) {
    const compressed = kind === 'compression';
    const width = compressed ? 8 : 25;
    drawing = `<rect x="25" y="80" width="370" height="120" rx="40" fill="#ead9d0" stroke="${C.rule}" stroke-width="2"/>${vessel(140,width)}<path d="M160 140 l35 -30 m-35 30 l35 30 m45 -30 l35 -30 m-35 30 l35 30" stroke="${C.blue}" stroke-width="5" fill="none"/>${compressed ? '<path d="M200 90 v25 m0 75 v-25" stroke="#973f35" stroke-width="4"/><path d="M194 109 l6 8 6 -8 M194 171 l6 -8 6 8" fill="none" stroke="#973f35" stroke-width="3"/>' : '<path d="M310 140 l-12 -7 v14 z" fill="white"/>'}${label(30,65,compressed?'Squeezing muscle presses vessel':'Relaxed heart muscle')}${label(30,225,compressed?'Narrow vessel · restricted flow':'Open coronary vessel · blood reaches muscle')}`;
  } else if (kind === 'fast' || kind === 'rateview') {
    const seconds = Math.max(0,60/rate-baseline.squeezeSeconds), w = 260*seconds/1.2, normalWidth = 260*normalSeconds/1.2;
    drawing = `${label(30,75,'Relaxation per beat · same scale')}${ghost(`<rect x="30" y="95" width="${normalWidth}" height="26" rx="4"/>`)}${label(150,114,`Normal: ${normalSeconds.toFixed(2)} s`)}<rect data-part="diastole" x="30" y="150" width="${w}" height="26" rx="4" fill="${C.blue}"/>${label(30,205,`${Math.round(rate)} bpm: ${seconds.toFixed(2)} s`)}${label(30,230,`Squeeze held at ${baseline.squeezeSeconds.toFixed(2)} s in this model`)}`;
  } else if (kind === 'nitrates' || kind === 'tension') {
    const r = kind === 'nitrates' ? lerp(61,38,t) : 54;
    drawing = `<circle data-part="preload" cx="255" cy="145" r="${r}" fill="#ead9d0" stroke="#973f35" stroke-width="9"/>${label(205,225,'Ventricle: filling / stretch')}${vessel(145,kind==='nitrates'?lerp(14,25,t):14)}${ghost('<circle cx="255" cy="145" r="61"/>')}${label(30,110,'Vein → filling')}${label(30,245,kind==='nitrates'?'Vein relaxes; filling and wall tension fall':'More filling stretches the wall')}`;
  } else if (kind === 'dhp') {
    drawing = `${label(30,75,'Normal artery')}${ghost('<rect x="45" y="90" width="310" height="14" rx="7"/>')}${label(30,150,'Dilated artery · less resistance to flow')}${vessel(185,lerp(14,32,t))}`;
  } else if (kind === 'oxygen') {
    const count = Math.round(lerp(6,3,t));
    const dots = (y, n, outlined = false) => Array.from({length:n},(_,i)=>`<circle cx="${85+i*45}" cy="${y}" r="10" ${outlined ? `fill="none" stroke="${C.ghost}" stroke-width="3" stroke-dasharray="5 3"` : 'fill="#a34238"'}/>`).join('');
    drawing = `${label(30,78,'Normal: oxygen carried in blood')}${ghost('<rect x="45" y="91" width="310" height="34" rx="17"/>')}${dots(108,6,true)}${label(30,155,'Less oxygen carried at the same flow')}${vessel(185,34)}${dots(185,count)}${label(30,235,'Each circle represents oxygen carried')}`;
  } else if (kind === 'delivery') {
    drawing = `${label(30,80,'Blood in coronary vessel')}${vessel(120,36)}${[95,155,215,275].map(x=>`<circle cx="${x}" cy="120" r="9" fill="#a34238"/>`).join('')}<path d="M155 143 v35 m-7 -9 l7 9 7 -9 M255 143 v35 m-7 -9 l7 9 7 -9" fill="none" stroke="${C.rule}" stroke-width="3"/><circle cx="155" cy="190" r="9" fill="#a34238"/><circle cx="255" cy="190" r="9" fill="#a34238"/>${label(30,225,'Oxygen leaves blood for heart muscle')}${label(30,250,'Each circle represents oxygen')}`;
  } else if (kind === 'beta' || kind === 'nondhp') {
    const drugRate = cv.states.find(s => s.id === kind).model.rate;
    const currentRate = lerp(baseline.rate, drugRate, t);
    const beatLine = (y, r, count, normal = false) => Array.from({length:5},(_,i)=>`<circle cx="${60+i*65}" cy="${y}" r="${r}" ${normal ? `fill="none" stroke="${C.ghost}" stroke-width="3" stroke-dasharray="4 3"` : 'fill="#a34238"'} opacity="${Math.max(0, Math.min(1, count-i))}"/>`).join('');
    drawing = `${label(30,75,`Normal: ${baseline.rate} beats per minute`)}${ghost('<rect x="35" y="85" width="335" height="37" rx="18"/>')}${beatLine(104,8,5,true)}${label(30,151,`Medicine: ${Math.round(currentRate)} beats per minute`)}<rect x="35" y="160" width="335" height="37" rx="18" fill="#ead9d0"/>${beatLine(179,lerp(8,5,t),5*currentRate/baseline.rate)}${label(30,225,'Fewer beats in the same time window')}${label(30,250,'Smaller marks show weaker squeezes')}`;
  } else if (['strength','demand','rate','balance'].includes(kind)) {
    drawing = `${ghost('<circle cx="100" cy="145" r="48"/>')}<circle data-part="strength" cx="100" cy="145" r="48" fill="#ead9d0" stroke="#973f35" stroke-width="8"/><path d="M155 145 h75 m-10 -7 l10 7 -10 7" fill="none" stroke="${C.rule}" stroke-width="3"/>${label(35,225,'Muscle work')}${label(245,100,'Oxygen needed')}${Array.from({length:5},(_,i)=>`<circle cx="${255+i*27}" cy="145" r="9" fill="${C.blue}"/>`).join('')}${label(245,200,'Oxygen demand')}`;

  }
  const directions = { nitrates: 'Vein diameter ↑   Filling ↓   Wall tension ↓', beta: 'Heart rate ↓   Squeeze strength ↓', dhp: 'Artery diameter ↑   Resistance ↓', nondhp: 'Heart rate ↓   Squeeze strength ↓', fast: 'Heart rate ↑   Relaxation time ↓', oxygen: 'Oxygen carried ↓' };
  if (directions[kind]) drawing += text(30, 280, directions[kind], 'xs', 'start');
  if (['cycle','compression','diastole','supply'].includes(kind)) drawing = `<g transform="translate(0 20)">${drawing}</g>`;
  const descriptions = {
    supply: 'A relaxed heart muscle surrounds an open coronary vessel carrying blood toward the muscle.',
    cycle: 'Two panels show the sequence: squeezing muscle compresses a narrow vessel, then relaxation lets the vessel open and flow return.',
    compression: 'Squeezing heart muscle presses inward on a narrow coronary vessel, restricting flow.',
    diastole: 'Relaxed heart muscle surrounds an open coronary vessel, allowing blood to reach the muscle.',
    delivery: 'Oxygen circles travel in a coronary vessel and move into heart muscle.',
    demand: 'An arrow connects working heart muscle to the oxygen it needs.',
    rate: 'Working heart muscle points toward oxygen demand; more beats mean more work.',
    tension: 'A filled ventricle is stretched, illustrating the wall tension associated with filling.',
    strength: 'Working heart muscle points toward oxygen demand; a stronger squeeze needs more oxygen.',
    balance: 'An arrow connects heart muscle work with the oxygen needed to support it.',
    nitrates: 'The vein widens and the ventricle shrinks inside its dashed normal outline, showing reduced filling and wall tension.',
    beta: 'Compared with outlined normal beats, fewer and smaller marks show a slower rate and weaker squeezes.',
    dhp: 'A wide dilated artery appears below a separate dashed outline of the narrower normal artery, showing reduced resistance.',
    nondhp: 'Compared with outlined normal beats, fewer and smaller marks show a slower rate and weaker squeezes.',
    fast: `The relaxation bar shortens below the dashed normal reference to ${Math.max(0,60/rate-baseline.squeezeSeconds).toFixed(2)} seconds per beat.`,
    oxygen: 'Three oxygen circles in the lower vessel contrast with six outlined circles in the normal reference, showing less oxygen carried at the same flow.',
    rateview: `At ${Math.round(rate)} beats per minute, relaxation lasts ${Math.max(0,60/rate-baseline.squeezeSeconds).toFixed(2)} seconds per beat, shown below the dashed normal reference.`
  };
  return svg(`${line1}: ${line2}. ${descriptions[kind]}`, `${text(30,30,line1,'sm b','start')}${text(30,50,line2,'xs','start')}<g data-part="${part}">${drawing}</g>`, {h:310});
}
const scenes = {};
for (const kind of Object.keys(topics)) scenes[kind] = () => picture(kind);
for (const kind of Object.keys(changes)) scenes[kind] = { duration: 1800, render: t => picture(kind, t) };
function render() {
  if (!cv) return;
  const v = cv.values[0], rate = Number($('#rate').value), b = cv.modelBaseline;
  const state = cv.states.find(s => s.id === $('#clinical-state').value);
  const seconds = Math.max(0, 60 / rate - b.squeezeSeconds);
  $('#rate-out').textContent = `${rate} ${v.unit}`;
  $('#model-results').textContent = `Model heart rate: ${rate} ${v.unit}. Relaxation per beat: ${seconds.toFixed(2)} seconds. Relative demand: ${(rate / b.rate).toFixed(2)} times baseline.`;
  $('#state-summary').textContent = `${state.summary} ${[{source: state.source, where: state.where, excerpt: state.excerpt}, ...(state.additionalExcerpts || [])].map(q => `Source: ${cv.sources[q.source]}, ${q.where}. “${q.excerpt}”`).join(' ')}`;
  const dir = state.id === 'baseline' && rate !== cv.modelBaseline.rate ? null : state.shifts.rate;
  const status = rate < v.low ? 'below typical range' : rate > v.high ? 'above typical range' : 'within typical range';
  const pos = n => 20 + 400 * (n - v.modelMin) / (v.modelMax - v.modelMin);
  $('#value-rows').innerHTML = `<div class="value-row" data-cv="${esc(v.id)}"><div><b>${esc(v.label)}</b> <span class="reading">${rate} ${v.unit}</span></div><svg class="gauge" viewBox="0 0 440 50" role="img" aria-label="Resting heart rate range and model marker"><line x1="20" y1="25" x2="420" y2="25" stroke="${C.rule}" stroke-width="6"/><line x1="${pos(v.low)}" y1="25" x2="${pos(v.high)}" y2="25" stroke="${C.muted}" stroke-width="12"/><line x1="${pos(rate)}" y1="9" x2="${pos(rate)}" y2="41" stroke="${C.blue}" stroke-width="4"/></svg><p>Model: ${status}. Typical range: ${v.low} to ${v.high} ${v.unit}.</p><p class="direction">${dir ? ({up:'↑ Higher',down:'↓ Lower',none:'↔ Unchanged',variable:'Variable'})[dir] : 'No rate direction stated for this state.'}</p><p>${esc(v.where)}: “${esc(v.excerpt)}”</p></div>`;
  $('#explore-visual').innerHTML = picture('rateview', 1, rate);
  $('#clinical-visual').innerHTML = picture(state.id in changes ? state.id : 'supply');
}
async function load() {
  try {
    const response = await fetch('./clinical-values.json');
    if (!response.ok) throw new Error('Reference file unavailable');
    cv = await response.json();
    $('#disclaimer').textContent = cv.disclaimer;
    $('#clinical-state').innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');
    $('#sources').innerHTML = Object.values(cv.sources).map(s => `<li>${esc(s)}</li>`).join('');
    const input = $('#rate'); input.min = cv.values[0].modelMin; input.max = cv.values[0].modelMax; input.value = cv.modelBaseline.rate;
    input.addEventListener('input', () => { $('#clinical-state').value = 'baseline'; render(); });
    $('#clinical-state').addEventListener('change', e => { input.value = cv.states.find(s => s.id === e.target.value).model.rate; render(); });
    $('#reset').addEventListener('click', () => { input.value = cv.modelBaseline.rate; $('#clinical-state').value = 'baseline'; render(); });
    render();
  } catch (error) { $('#disclaimer').textContent = `Reference values could not be loaded: ${error.message}`; }
}
lesson({ scenes, before: load, onTab: { clinical: render, explore: render } });
