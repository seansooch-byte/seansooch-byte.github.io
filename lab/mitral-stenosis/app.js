import { lesson } from '/lab/kit/kit.js';
import { svg, text, arrowTo, C, ghost } from '/lab/kit/draw.js';
import { heartSection } from '/lab/kit/art/heart.js';
import { solve } from './model.js';

const $ = s => document.querySelector(s);
const titles = {route:'Blood returns from lungs',valve:'The inlet opens',filling:'The ventricle fills',narrow:'The opening narrows',pressure:'Upstream pressure rises',backward:'Pressure travels backward',congestion:'Lung vessels fill under pressure',time:'Filling takes time',kick:'The atrium adds a push',compare:'Forward flow is obstructed',obstruction:'Atrial pressure rises',pulmonary:'Lung vein pressure rises',fast:'Filling time falls',af:'Atrial push is lost',right:'Right-heart workload rises'};
const changed = ['obstruction','pulmonary','fast','af','right'];
function picture(kind, t = 1) {
  const ink='#171916', blue='#254dff', red='#b3261e';
  const label=(x,y,s)=>text(x,y,s,'sm');
  const arrow=(x1,y1,x2,y2,color=blue)=>`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${color}" stroke-width="4" fill="none" marker-end="url(#tip)"/>`;
  const defs=`<defs><marker id="tip" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="context-stroke"/></marker></defs>`;
  const chamber=(x,y,w,h,name,part,style='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="35" fill="#f5eee6" stroke="${ink}" stroke-width="3" data-part="${part}" ${style}/>${label(x+w/2,y+h/2+6,name)}`;
  const heart=(gap=70)=> chamber(170,35,140,90,'Left atrium','atrium')+chamber(160,185,160,125,'Left ventricle','ventricle')+`<path data-part="mitral" d="M165 155 H${240-gap/2} M${240+gap/2} 155 H315" stroke="${red}" stroke-width="10"/><path d="M170 125 V185 M310 125 V185" stroke="${ink}" stroke-width="3"/>`+label(390,160,'Mitral valve');
  const g=(content)=>`<g opacity=".65" fill="none" stroke="#8a8f84" stroke-width="3" stroke-dasharray="6 5">${content}</g>`;
  let body='';
  if(kind==='route') body=heart()+label(65,60,'Lungs')+arrow(65,85,165,85)+arrow(240,125,240,185)+label(65,115,'Blood →');
  if(kind==='valve') body=heart()+arrow(240,125,240,185)+label(240,340,'Open during filling ↓');
  if(kind==='filling') body=heart()+arrow(240,125,240,205)+`<path d="M180 270 Q240 235 300 270 V285 Q240 310 180 285Z" fill="${blue}" opacity=".25"/>`+label(240,340,'Relaxed chamber fills ↓');
  if(kind==='narrow') body=heart(18)+arrow(240,125,240,185)+label(240,340,'Narrow opening ↓');
  if(kind==='pressure') body=heart(18)+arrow(240,125,240,185)+label(65,80,'Higher pressure')+label(65,250,'Lower pressure')+label(240,340,'Pressure difference drives flow');
  if(kind==='backward') body=heart(18)+`<ellipse cx="65" cy="85" rx="45" ry="55" fill="#f5eee6" stroke="${ink}" stroke-width="3"/>`+label(65,90,'Lungs')+arrow(165,85,110,85,red)+label(100,175,'Pressure ←');
  if(kind==='congestion') body=`<ellipse cx="240" cy="165" rx="135" ry="120" fill="#f5eee6" stroke="${ink}" stroke-width="3"/>`+label(240,75,'Lung tissue')+`<path d="M145 165 H335" stroke="${red}" stroke-width="24"/>`+label(240,170,'Lung vessel')+arrow(190,190,190,240)+arrow(290,190,290,240)+label(240,290,'Fluid moves into tissue ↓');
  if(kind==='time') body=g('<rect x="100" y="110" width="260" height="60" rx="8"/>')+`<rect x="100" y="110" width="260" height="60" rx="8" fill="${blue}" opacity=".65"/>`+label(240,75,'Time available for filling')+label(240,220,'Diastole: blood crosses valve')+label(240,270,'Dashed outline: normal time');
  if(kind==='fast') { const h=80-35*t; body=label(240,35,'Fixed narrow valve')+`<path d="M145 95 H231 M249 95 H335" stroke="${red}" stroke-width="10"/>`+arrow(240,55,240,125)+g('<path d="M155 145 V285 H325 V145 M155 205 H325"/>')+`<path d="M155 145 V285 H325 V145" fill="none" stroke="${ink}" stroke-width="3"/><rect x="158" y="${282-h}" width="164" height="${h}" fill="${blue}" opacity=".35"/>`+label(240,320,'Faster rate: filling falls ↓')+label(240,350,'Dashed line: usual-rate filling'); }
  if(kind==='kick'||kind==='af') {body=heart(kind==='af'?18:70)+g('<path d="M120 55 L155 80 M120 105 L155 90"/>')+`<g opacity="${kind==='af'?1-t:1}">${arrow(120,55,165,80)}${arrow(120,110,165,90)}</g>`+arrow(240,125,240,185)+``+label(240,340,kind==='af'?'Coordinated atrial push falls ↓':'Atrial contraction adds a push ↓');}
  if(kind==='compare') body=label(120,60,'Stenosis')+label(360,60,'Regurgitation')+`<path d="M35 150 H110 M130 150 H205 M275 150 H445" stroke="${red}" stroke-width="10"/>`+arrow(120,90,120,210)+arrow(360,210,360,90,red)+label(120,255,'Reduced flow ↓')+label(360,255,'Backward leak ↑');
  if(kind==='obstruction') {const gap=70-52*t; body=g('<path d="M165 155 H205 M275 155 H315"/>')+heart(gap)+arrow(240,125,240,185)+label(240,340,'Opening narrows; atrial pressure ↑');}
  if(kind==='pulmonary') body=heart(18)+`<ellipse cx="65" cy="85" rx="${30+15*t}" ry="${35+15*t}" fill="#f5eee6" stroke="${red}" stroke-width="3"/>`+g('<ellipse cx="65" cy="85" rx="30" ry="35"/>')+label(65,90,'Lungs')+arrow(165,85,110-15*t,85,red)+label(105,175,'Lung vein pressure ↑');
  if(kind==='right') body=`<ellipse cx="135" cy="190" rx="${65+20*t}" ry="${80+20*t}" fill="#f5eee6" stroke="${red}" stroke-width="3"/>`+g('<ellipse cx="135" cy="190" rx="65" ry="80"/>')+label(135,185,'Right')+label(135,210,'ventricle')+`<ellipse cx="360" cy="100" rx="70" ry="55" fill="#f5eee6" stroke="${ink}" stroke-width="3"/>`+label(360,105,'Lungs')+arrow(200,155,285,110)+label(260,280,'Lung pressure ↑')+label(260,315,'Right ventricle workload ↑');
  const descriptions={route:'Blood flows from the lungs into the left atrium and through the mitral valve to the left ventricle.',valve:'An open mitral valve allows blood to flow from the left atrium to the left ventricle.',filling:'Blood passes through the open mitral valve and fills the relaxed left ventricle.',narrow:'Blood passes through a narrowed mitral valve opening.',pressure:'Blood flows across a narrow valve from higher atrial pressure to lower ventricular pressure.',backward:'Pressure travels backward from the left atrium toward the lungs.',congestion:'Fluid moves from a lung vessel into surrounding lung tissue.',time:'A bar represents the time available for blood to cross the valve during filling.',kick:'Atrial contraction adds a push toward the ventricle.',compare:'A narrow valve restricts forward flow, while a leaking valve allows backward flow.',obstruction:'The mitral opening narrows and atrial pressure rises, compared with the dashed normal opening.',pulmonary:'Lung pressure rises as pressure travels backward from the atrium, compared with the dashed outline.',fast:'With a fixed narrow valve, shorter filling time reduces ventricular filling below the dashed usual-rate level.',af:'The coordinated atrial push disappears compared with the dashed normal push, while passive flow continues through the narrowed valve.',right:'The right ventricle enlarges compared with its dashed outline as lung pressure and workload rise.'};
  return svg(descriptions[kind],defs+body,{h:360});
}
const scenes = Object.fromEntries(Object.keys(titles).map(k => [k, changed.includes(k) ? {duration:1800,render:t=>picture(k,t)} : () => picture(k)]));
let cv;
function update() {
  const opening=+$('#opening').value/100, time=+$('#rate').value/100, m=solve(opening,time);
  $('#opening-out').textContent=Math.round(opening*100)+'%'; $('#rate-out').textContent=Math.round(time*100)+'%';
  $('#model-results').textContent=`Filling index: ${m.filling.toFixed(2)} · upstream pressure index: ${m.pressure.toFixed(2)} (normal = 1)`;
  $('#explore-visual').innerHTML=picture('obstruction',1-opening);
  if (!cv) return;
  const state=cv.states.find(s=>s.id===$('#clinical-state').value);
  $('#state-summary').textContent=state.summary;
  const v=cv.values[0], area=v.low+(v.high-v.low)/2;
  const current=area*(0.2+0.8*opening), row=$('[data-cv="area"]');
  row.querySelector('.reading').textContent=`Model: ${current.toFixed(1)} ${v.unit}`;
  row.querySelector('.status').textContent=current<v.low?'Below typical range':current>v.high?'Above typical range':'Within typical range';
  row.querySelector('.direction').textContent=state.shifts.area==='down'?'Expected state shift: ↓ Decreases':'Expected state shift: → No change';
  row.querySelector('.marker').setAttribute('x1',20+current/7*360); row.querySelector('.marker').setAttribute('x2',20+current/7*360);
}
async function load() {
  try {
    const res=await fetch('./clinical-values.json'); if(!res.ok) throw Error('Reference file unavailable'); cv=await res.json();
    $('#disclaimer').textContent=cv.disclaimer;
    $('#clinical-state').innerHTML=cv.states.map(s=>`<option value="${s.id}">${s.label}</option>`).join('');
    $('#value-rows').innerHTML=cv.values.map(v=>`<div class="value-row" data-cv="${v.id}"><div><h3>${v.label}</h3><div class="reading"></div><div class="status"></div><div class="direction"></div></div><div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="Typical valve area band and model marker"><path class="track" d="M20 23 H380"/><rect class="band" x="${20+v.low/7*360}" y="12" width="${(v.high-v.low)/7*360}" height="22"/><line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key">Typical: ${v.low} to ${v.high} ${v.unit}; blue line is the teaching model.</div></div><div class="citation">${v.where} [${v.source}]</div></div>`).join('');
    $('#sources').innerHTML=Object.entries(cv.sources).map(([k,v])=>`<li>[${k}] ${v}</li>`).join('');
    $('#clinical-state').addEventListener('change',e=>{ $('#opening').value=e.target.value==='stenosis'?20:100; update(); });
  } catch(e) { $('#disclaimer').textContent='Reference values could not be loaded.'; }
  for (const id of ['opening','rate']) $('#'+id).addEventListener('input',update);
  update();
}
lesson({ scenes, before: load, onTab: { clinical:update, explore:update } });
