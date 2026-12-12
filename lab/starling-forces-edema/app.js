import { lesson } from '/lab/kit/kit.js';
import { svg, text } from '/lab/kit/draw.js';
import { arrowFixed, P, blob, fill } from '/lab/kit/art/core.js';
import { solve } from './model.js';
const $ = s => document.querySelector(s);
const names = {hydro:'Raised capillary hydrostatic pressure', oncotic:'Low plasma oncotic pressure', lymph:'Lymphatic obstruction', permeability:'Increased capillary permeability', interstitial:'Raised interstitial oncotic pressure'};
const labels = {hydro:'Outward push increases', oncotic:'Plasma protein pull decreases', lymph:'Lymph drainage decreases', permeability:'Protein leaks into tissue', interstitial:'Tissue protein pull increases'};
const arrow = (a,b,w=4) => arrowFixed(a,b,{col:P.ui.blue,w,head:{l:10,w:6}});
function picture(kind='baseline', amount=0) {
 const m=solve(kind,amount,baselines()), h=90+45*(m.tissue-1)*2;
 let ghost=amount ? '<rect x="60" y="155" width="360" height="90" rx="14" fill="none" stroke="#8a8f84" stroke-width="2" stroke-dasharray="6 5"/>' : '';
 if (amount) {
  const normal = {hydro:'<path d="M125 275 V225 M119 235 L125 225 L131 235"/>', oncotic:'<path d="M205 220 V285 M199 275 L205 285 L211 275"/>', lymph:'<path d="M345 210 V125 H405 M395 119 L405 125 L395 131"/>', permeability:'<path d="M285 245 H335"/><circle cx="310" cy="280" r="6"/>', interstitial:'<circle cx="260" cy="210" r="6"/>'};
  ghost += `<g fill="none" stroke="#68766e" stroke-width="2" stroke-dasharray="5 4">${normal[kind] || ''}</g>${text(65,110,'Dashed: normal','sm','start')}`;
 }
 const tissue=`<rect class="tissue" data-part="tissue" x="60" y="${245-h}" width="360" height="${h}" rx="14"/>`;
 const dots=(positions,part='protein')=>positions.map(([x,y])=>`<path data-part="${part}" d="${blob(x,y,6,{lobes:3,wobble:.1,seed:2})}" fill="${fill('protein')}" stroke="${P.protein.line}"/>`).join('');
 let feature='';
 if (kind==='hydrostatic'||kind==='hydro') feature=`<g data-part="push">${arrow([145,275],[145,225-(kind==='hydro'?30*amount:0)],4+4*amount)}</g>`;
 if (kind==='plasma'||kind==='oncotic') feature=arrow([225,220+20*(1-m.pull)/.4],[225,285],4);
 if (kind==='tissuepressure') feature=arrow([145,210],[145,260],4);
 if (kind==='tissue') feature=dots([[260,210],[290,195],[320,215],[345,190]])+arrow([225,270],[225,220],4);
 if (kind==='balance') feature=arrow([130,270],[130,225],4)+arrow([200,220],[200,265],4)+arrow([270,220],[270,265],4)+arrow([340,270],[340,225],4);
 if (kind==='lymph'||kind==='drainage'||kind==='edema') feature=`<path data-part="lymph" d="M360 210 V125 H420" fill="none" stroke="#6b8e80" stroke-width="${kind==='lymph'?10-6*amount:10}"/>`+arrow([375,125],[405-18*amount,125],3)+(kind==='lymph'&&amount>.05?'<path d="M382 114 L396 136 M396 114 L382 136" stroke="#b3261e" stroke-width="4"/>':'');
 if(kind==='permeability') feature=dots([[310,280-70*Math.max(0,(amount-.25)/.75)]]);
 if(kind==='interstitial') feature=dots([[260,210],[290,195],[320,215],[345,190]].slice(0,1+Math.ceil(3*amount)))+arrow([225,280],[225,245-25*m.tissuePull],4);
 const title=(labels[kind] ? (amount > 0 ? labels[kind] : 'Normal balance') : null) || ({capillary:'A capillary and tissue',wall:'A thin vessel wall',hydrostatic:'Blood pushes outward',tissuepressure:'Positive tissue pressure pushes inward',plasma:'Plasma proteins pull inward',tissue:'Tissue proteins pull outward',balance:'Four forces act together',drainage:'Lymph returns tissue fluid',edema:'Fluid accumulates in tissue'}[kind]||'Normal balance');
 return svg(`A capillary and surrounding tissue show ${title.toLowerCase()}. The vessel remains in place while the tissue space changes.`, `${text(240,35,title,'sm b')} ${tissue}<rect data-part="capillary" x="60" y="245" width="360" height="65" rx="18" fill="#e8b2aa"/><path d="M78 245 H${kind==='permeability' ? 310-12*Math.min(1,amount*4) : 402} M${kind==='permeability' ? 310+12*Math.min(1,amount*4) : 402} 245 H402 A18 18 0 0 1 420 263 V292 A18 18 0 0 1 402 310 H78 A18 18 0 0 1 60 292 V263 A18 18 0 0 1 78 245" fill="none" stroke="#9d504a" stroke-width="3"/><path data-part="wall" d="${kind==='permeability' && amount ? `M75 245 H${310-12*Math.min(1,amount*4)} M${310+12*Math.min(1,amount*4)} 245 H405` : 'M75 245 H405'}" stroke="#873f3b" stroke-width="5"/>${dots([[110,280],[185,280],[270,280],[360,280]])}${feature}${ghost}${text(80,345,'Capillary','sm','start')}${text(400,345,'Tissue above','sm','end')}`,{h:365});
}
const scenes={};
for(const k of ['capillary','wall','hydrostatic','tissuepressure','plasma','tissue','balance','drainage','edema']) scenes[k]=()=>picture(k,k==='edema' ? .8 : 0);
for(const k of Object.keys(names)) scenes[k]={duration:3000,render:t=>picture(k,t)};
let cv, kind='hydro', strength=0;
const baselines=()=>Object.fromEntries(cv.values.map(v=>[v.modelKey,v.typical]));
function update(){
 const active=strength?kind:'baseline', m=solve(kind,strength,baselines()), state=cv.states.find(s=>s.id===active);
 $('#clinical-state').value=active; $('#mechanism').value=kind; $('#strength').value=$('#clinical-strength').value=strength*100;
 $('#strength-out').textContent=$('#clinical-strength-out').textContent=`${Math.round(strength*100)}% (illustrative)`;
 $('#clinical-visual').innerHTML=$('#explore-visual').innerHTML=picture(kind,strength);
 $('#state-summary').textContent=state.summary;
 $('#state-evidence').textContent=`"${state.excerpt}" ${state.where} [${state.source}]`;
 $('#model-results').textContent=`Illustrative model: capillary hydrostatic pressure ${m.hydro.toFixed(1)} mm Hg; plasma protein pull ${m.plasma.toFixed(1)} mm Hg; tissue protein pull ${m.tissuePull.toFixed(2)} times baseline; tissue space ${m.tissue.toFixed(2)} times baseline; lymph drainage ${m.drainage.toFixed(2)} times baseline.`;
 for (const v of cv.values) {
  const row=$(`[data-cv="${v.id}"]`), value=m[v.modelKey], direction=state.shifts[v.id];
  row.querySelector('.reading').textContent=`Model: ${value.toFixed(1)} ${v.unit} (illustrative)`;
  row.querySelector('.status').textContent=value < v.typical ? 'Below cited estimate' : value > v.typical ? 'Above cited estimate' : 'At cited estimate';
  row.querySelector('.direction').textContent=direction ? `${direction === 'up' ? '↑' : '↓'} ${v.label}: ${direction === 'up' ? 'increased' : 'decreased'}` : 'No cited direction for this value';
  const x=20+Math.max(0,Math.min(1,value/50))*360; row.querySelector('.marker').setAttribute('x1',x); row.querySelector('.marker').setAttribute('x2',x);
 }
}
async function load(){
 const response=await fetch('./clinical-values.json'); cv=await response.json();
 $('#disclaimer').textContent=cv.disclaimer;
 $('#clinical-state').innerHTML=cv.states.map(s=>`<option value="${s.id}">${s.label}</option>`).join('');
 $('#mechanism').innerHTML=Object.entries(names).map(([id,n])=>`<option value="${id}">${n}</option>`).join('');
 $('#value-rows').innerHTML=cv.values.map(v=>`<div class="value-row" data-cv="${v.id}"><div><h3>${v.label}</h3><div class="reading"></div><div class="status"></div><div class="direction"></div></div><div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="Typical value tick and illustrative model marker"><path class="track" d="M20 23 H380"/><path class="typical" d="M200 8 V38"/><line class="marker" x1="200" x2="200" y1="4" y2="42"/></svg><div class="key">Cited typical value: ${v.typical} ${v.unit}; tick. Blue line: illustrative model.</div></div><div class="citation">"${v.excerpt}" ${v.where} [${v.source}]</div></div>`).join('');
 $('#sources').innerHTML=Object.entries(cv.sources).map(([id,s])=>`<li>[${id}] ${s}</li>`).join('');
 $('#clinical-state').addEventListener('change',e=>{if(e.target.value==='baseline') strength=0; else {kind=e.target.value; strength=.5;} update();});
 $('#mechanism').addEventListener('change',e=>{kind=e.target.value;if(!strength) strength=.5; update();});
 for(const id of ['strength','clinical-strength']) $(`#${id}`).addEventListener('input',e=>{strength=+e.target.value/100;update();});
 update();
}
lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
