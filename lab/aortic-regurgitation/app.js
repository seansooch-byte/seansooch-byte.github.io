import { lesson } from '/lab/kit/kit.js';
import { svg, text, arrowFixed, C } from '/lab/kit/draw.js';
import { artGhost } from '/lab/kit/art/core.js';
import { leftHeart } from '/lab/kit/art/heart.js';
import { solve } from './model.js';

const titles = {route:'Blood travels onward',valve:'The aortic valve closes during ventricular relaxation',systole:'Blood moves forward',diastole:'Blood enters the ventricle',leak:'Blood returns in diastole',two:'Blood enters from two directions',forward:'The next squeeze ejects both',pressure:'Pressure falls between beats',chronic:'Ventricle enlarges',acute:'Filling pressure rises',dilate:'Backward flow decreases',slow:'Backward flow increases',pulse:'Pulse pressure widens'};
const changes = ['chronic','acute','dilate','slow','pulse'];
const heart = leftHeart({ x: 28, y: 25, s: 0.95 });
function picture(kind, t = 1, time = 0.5) {
 const change = changes.includes(kind);
 const filling = !['route', 'systole', 'forward'].includes(kind);
 const normal = { volume: 120, mitral: 1, aortic: 0 };
 const state = { volume: kind === 'chronic' ? 120 + 40*t : 120, mitral: filling ? 1 : 0, aortic: filling ? 0 : 1 };
 const at = heart.atFor(state), valve = at.aortic, vent = at.ventricle, atrium = at.atrium;
 let body = heart.still(state).svg;
 if (change) body += `<g data-ghost="normal">${artGhost(heart.outline(normal))}</g>`;
 const flow = (from, to, width) => arrowFixed(`M${from[0]} ${from[1]} L${to[0]} ${to[1]}`, C.blue, width);
 const back = width => flow([valve[0]-4, valve[1]-18], [valve[0]+12, valve[1]+26], width);
 const incoming = () => flow([atrium[0], atrium[1]], [vent[0], vent[1]-10], 4);
 if (['route','systole','forward'].includes(kind)) body += flow([valve[0]+12,valve[1]+25],[valve[0]-4,valve[1]-18],5);
 if (['diastole','two','explore'].includes(kind)) body += incoming();
 let leak = 0;
 if (['leak','two','pressure'].includes(kind)) leak = 5;
 if (['chronic','acute'].includes(kind)) leak = 5*t;
 if (kind === 'dilate') leak = 6 - 3*t;
 if (kind === 'slow') leak = 4 + 3*t;
 if (kind === 'explore') leak = t*time*9;
 if (leak > 0.05) body += back(leak);
 body += text(354, 45, 'Left heart', 'sm');
 if (kind === 'valve') body += text(354, 88, 'Valve closed', 'sm');
 if (kind === 'pressure') body += text(354, 88, 'Aortic pressure ↓', 'sm');
 if (kind === 'chronic') body += text(354, 88, 'Ventricle enlarges →', 'sm') + text(354, 120, 'Qualitative change', 'xs');
 if (kind === 'acute') body += text(354, 88, 'Filling pressure ↑', 'sm') + text(354, 120, 'Qualitative change', 'xs') + text(354, 152, 'Toward lungs ↑', 'sm');
 if (['dilate','slow'].includes(kind)) {
  const w = kind === 'dilate' ? 105 - 52*t : 70 + 52*t;
  const base = kind === 'dilate' ? 105 : 70;
  body += text(350, 82, 'Backward flow', 'sm');
  body += text(280, 120, 'Before', 'xs', 'start') + `<rect x="280" y="130" width="${base}" height="12" fill="#8a8f84"/>`;
  body += text(280, 178, 'Now', 'xs', 'start') + `<rect x="280" y="188" width="${w}" height="12" fill="${C.blue}"/>`;
  body += text(350, 240, kind === 'dilate' ? 'Leak decreases ↓' : 'Leak increases ↑', 'sm');
  body += text(350, 270, 'Bars: qualitative', 'xs');
 }
 if (kind === 'pulse') {
  body += text(350, 75, 'Systolic ↑', 'sm') + text(350, 230, 'Diastolic ↓', 'sm');
  body += `<line x1="350" y1="${115-25*t}" x2="350" y2="${190+25*t}" stroke="${C.blue}" stroke-width="5"/>`;
 }
 if (kind === 'explore') body += text(350, 100, `Backward flow`, 'sm') + text(350, 130, `${(t*time*100).toFixed(1)} relative units`, 'xs');
 return svg(`${titles[kind] || 'Live filling diagram'}. Connected left heart; arrows show blood flow.`, body, {h: 310});
}
const scenes = Object.fromEntries(Object.keys(titles).map(k => [k, changes.includes(k) ? {duration:2500,render:t=>picture(k,t)} : () => picture(k)]));
let cv;
const $ = s => document.querySelector(s);
function update() {
 const l=+$('#leak-control').value, t=+$('#time-control').value;
 $('#leak-out').textContent=l+'%'; $('#time-out').textContent=t+'%';
 $('#explore-visual').innerHTML=picture('explore',l/100,t/100);
 if (!cv) return;
 const v=cv.values[0], baseline=(v.low+v.high)/2, m=solve(l,t,baseline), row=$('[data-cv="pulse"]');
 $('#model-results').textContent=`Illustrative backward flow: ${m.backward.toFixed(1)} relative units per beat.`;
 const st=cv.states.find(s=>s.id===(l===0?'normal':'chronic'));
 $('#clinical-state').value=st.id;
 $('#state-summary').textContent=st.summary;
 const status=m.pulse<v.low?'below':m.pulse>v.high?'above':'within';
 row.querySelector('.reading').textContent=`Current illustrative model: ${m.pulse.toFixed(1)} ${v.unit}, ${status} the resting reference range`;
 const shift=st.shifts[v.id];
 row.querySelector('.direction').textContent=`Expected state shift: ${shift==='up'?'↑ Increased':shift==='down'?'↓ Decreased':'↔ No change'}`;
 const x=Math.min(380,20+m.pulse*3); row.querySelector('.marker').setAttribute('x1',x);row.querySelector('.marker').setAttribute('x2',x);
}
async function load(){
 try { const res=await fetch('./clinical-values.json'); cv=await res.json(); $('#disclaimer').textContent=cv.disclaimer;
 $('#clinical-state').innerHTML=cv.states.map(s=>`<option value="${s.id}">${s.label}</option>`).join('');
 $('#value-rows').innerHTML=cv.values.map(v=>`<div class="value-row" data-cv="${v.id}"><h3>${v.label}</h3><div class="reading"></div><div class="direction"></div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="Resting reference range and illustrative model marker"><path class="track" d="M20 23 H380"/><path class="typical" d="M${20+v.low*3} 23 H${20+v.high*3}" stroke-width="8"/><line class="marker" x1="0" x2="0" y1="4" y2="42"/></svg><p>Resting range: ${v.low}-${v.high} ${v.unit}. Model baseline: ${(v.low+v.high)/2} ${v.unit} (range midpoint). ${v.where} [${v.source}]</p></div>`).join('');
 $('#sources').innerHTML=Object.values(cv.sources).map(s=>`<li>${s}</li>`).join('')+cv.states.map(s=>`<li>${s.label}: ${s.where} [${s.source}]</li>`).join('');
 } catch(e) { $('#disclaimer').textContent='Reference values could not be loaded.'; }
 $('#clinical-state').addEventListener('change',()=>{ const normal=$('#clinical-state').value==='normal'; $('#leak-control').value=normal?0:30; $('#time-control').value=50; update(); });
 $('#leak-control').addEventListener('input',update); $('#time-control').addEventListener('input',update); update();
}
lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
