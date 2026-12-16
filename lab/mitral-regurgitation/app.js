import { lesson } from '/lab/kit/kit.js';
import { svg, text, lerp, f } from '/lab/kit/draw.js';
import { P, artGhost, arrowFixed } from '/lab/kit/art/core.js';
import { leftHeart } from '/lab/kit/art/heart.js';
import { split } from './model.js';

const $ = s => document.querySelector(s);
const heart = leftHeart({ x: 28, y: 25, s: 0.9, parts: { mitral: 'mitral', ventricle: 'ventricle', atrium: 'atrium' }, flow: true });
const labels = {
 normal: ['Left heart', 'valve between chambers'], fill: ['Relaxation', 'blood enters the pump'], eject: ['Ejection', 'valve closes'], leak: ['Leak during ejection', 'blood returns to atrium'], split: ['One stroke', 'two destinations'], return: ['Next filling', 'leaked blood returns'], remodel: ['Over time', 'chambers enlarge'], pressure: ['Arterial resistance', 'changes the split'], primary: ['Valve apparatus damaged', '↑ backward flow'], secondary: ['Ventricle dilates', '↑ backward flow'], vasodilation: ['Arteries relax', '↑ forward flow'], afterload: ['Resistance rises', '↑ backward flow'], acute: ['Sudden leak', '↑ atrial pressure']
};
function picture(kind, t = 1, amount = 20) {
 const changes = ['primary','secondary','vasodilation','afterload','acute'];
 const target = {primary:35,secondary:35,vasodilation:10,afterload:40,acute:35}[kind] ?? amount;
 const base = ['vasodilation','afterload'].includes(kind) ? 20 : 0;
 const leak = changes.includes(kind) ? lerp(base,target,t) : (['normal','fill','eject'].includes(kind) ? 0 : amount);
 const m = split(leak);
 const filling = ['fill','return','remodel'].includes(kind);
 const st = { volume: kind === 'remodel' ? 160 : filling ? 120 : 90, mitral: filling ? 1 : 0, aortic: filling ? 0 : 1, outflow: filling ? 0 : 0.7, inflow: filling ? 0.7 : 0 };
 let body = heart.still({...st, volume: kind === 'secondary' ? lerp(90,150,t) : st.volume}).svg;
 if (changes.includes(kind)) {
  body += artGhost(heart.outline(st));
  if (kind === 'primary' || kind === 'secondary') {
   const gap = 14*t;
   body += `<path d="M100 137 Q${f(112-gap)} ${f(141-12*t)} ${f(119-gap)} ${f(143-16*t)} M145 138 Q${f(135+gap)} 145 ${f(126+gap)} 145" fill="none" stroke="${P.ui.blue}" stroke-width="4" stroke-linecap="round"/>`;
   body += text(128, 268, kind === 'primary' ? '↑ damaged leaflet lifts' : '↑ leaflets pulled apart', 'xs b blue');
  }
  if (kind === 'secondary') body += text(128, 290, '↑ ventricle widens', 'xs b blue');
  if (kind === 'acute') {
   body += `<circle cx="126" cy="104" r="${f(8+14*t)}" fill="${P.ui.red}" fill-opacity="${f(.1+.25*t)}"/>`;
   body += arrowFixed([177,130],[177,130-35*t],{col:P.ui.blue,w:3});
   body += text(120, 275, '↑ left atrial pressure', 'xs b blue');
  }
 }
 body += text(375, 40, labels[kind][0], 'sm b');
 body += text(375, 68, labels[kind][1], 'xs b blue');
 if (kind === 'return') {
  body += arrowFixed([170,105],[150,155],{col:P.ui.blue,w:5});
  body += text(375, 145, 'Leaked blood', 'sm b');
  body += text(375, 173, 'returns to ventricle', 'xs b blue');
 } else if (kind === 'remodel') {
  body += `<ellipse cx="165" cy="104" rx="49" ry="37" fill="none" stroke="${P.ui.blue}" stroke-width="3" stroke-dasharray="6 4"/>`;
  body += text(375, 145, 'Atrium enlarges', 'sm b');
  body += text(375, 180, 'Ventricle enlarges', 'sm b');
 } else {
 body += text(305, 115, 'Forward', 'sm b', 'start');
 body += `<rect x="305" y="136" width="${f(150*m.forward/100)}" height="16" fill="${P.ui.blue}"/>`;
 body += text(305, 199, 'Backward', 'sm b', 'start');
 body += `<rect x="305" y="219" width="${f(150*m.back/100)}" height="16" fill="${P.ui.red}"/>`;
 if (leak > 0) body += arrowFixed([230,190],[230,145],{col:P.ui.blue,w:Math.max(2,leak/8)});
 body += text(375, 282, 'bars: illustrative split', 'xs muted');
 }
 return svg(`Left heart in a frontal cutaway. ${labels[kind].join(': ')}. The bars show the illustrative forward and backward portions of the stroke.`,body,{h:310});
}
const scenes = {};
for (const kind of Object.keys(labels)) {
 if (['primary','secondary','vasodilation','afterload','acute'].includes(kind)) scenes[kind] = { duration: 3000, render: t => picture(kind,t) };
 else scenes[kind] = () => picture(kind);
}
let cv;
function update() {
 const n = +$('#leak').value, m = split(n);
 $('#leak-out').textContent = `${m.back}%`;
 $('#model-results').textContent = `Illustrative stroke: ${m.forward} parts forward, ${m.back} parts backward out of 100 parts.`;
 $('#explore-visual').innerHTML = picture('split',1,n);
 if (cv) renderClinical();
}
function renderClinical() {
 const state = cv.states.find(s => s.id === $('#clinical-state').value);
 const m = split(+$('#leak').value);
 $('#state-summary').textContent = state ? state.summary + ' ' + state.where : 'Custom slider value; no clinical state selected.';
 $('#value-rows').innerHTML = cv.values.map(v => {
  const value = m[v.modelKey], x = 20 + 360 * value / 60;
  const category = v.categories.find(c => (c.lower == null || (c.lowerInclusive ? value >= c.lower : value > c.lower)) && (c.upper == null || (c.upperInclusive ? value <= c.upper : value < c.upper)));
  const status = category ? `within the ${category.label} category` : 'not classified by the quoted boundaries';
  const direction = state ? {none: 'no change', up: 'higher', down: 'lower'}[state.shifts[v.id]] : 'not specified for a custom value';
  return `<div class="value-row" data-cv="${v.id}"><div><h3>${v.label}</h3><div class="reading">Severity categories are listed below</div><div class="status">Model: ${value} ${v.unit}, ${status}</div><div class="direction">Expected direction: ${direction} compared with ${cv.comparisonBaseline}</div></div><div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="Marker shows model regurgitant fraction on a scale from 0 to 60 percent"><path class="track" d="M20 23 H380"/><line class="marker" x1="${x}" x2="${x}" y1="4" y2="42"/></svg><div class="key">Blue marker: illustrative model fraction; severity categories are separate from normal reference ranges.</div></div><div class="citation">${v.where} [${v.source}]. ${v.note}</div></div>`;
 }).join('') + cv.referenceValues.map(v => `<div class="value-row"><div><h3>${v.label}</h3><div class="reading">Normal reference: ${v.low}-${v.high} ${v.unit}</div><div class="status">Not calculated by this model.</div></div><div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="Normal reference band ${v.low} to ${v.high} percent on a scale from 0 to 100 percent"><path class="track" d="M20 23 H380"/><rect class="band" x="${20 + 360*v.low/100}" y="12" width="${360*(v.high-v.low)/100}" height="22"/></svg><div class="key">Shaded band: normal reference range.</div></div><div class="citation">${v.where} [${v.source}].</div></div>`).join('');
}
async function load() {
 $('#leak').addEventListener('input', () => { if (cv) $('#clinical-state').value = ''; update(); });
 update();
 try {
  const res = await fetch('./clinical-values.json'); if (!res.ok) throw Error('Reference data unavailable');
  cv = await res.json(); $('#disclaimer').textContent = cv.disclaimer;
  const select = $('#clinical-state');
  select.innerHTML = '<option value="">Custom slider value</option>' + cv.states.map(s => `<option value="${s.id}">${s.label}</option>`).join('');
  select.value = cv.states[0].id;
  select.addEventListener('change', () => { const state = cv.states.find(s => s.id === select.value); if (state) $('#leak').value = state.modelValue; update(); });
  renderClinical();
  $('#sources').innerHTML = Object.values(cv.sources).map(s=>`<li>${s}</li>`).join('');
 } catch(e) { $('#disclaimer').textContent = 'Reference values could not be loaded.'; }
}
lesson({ scenes, before: load, onTab: { explore: update } });
