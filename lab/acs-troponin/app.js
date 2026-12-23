import { lesson } from '/lab/kit/kit.js';
import { svg, text, arrowTo, ghost, lerp, esc } from '/lab/kit/draw.js';
import { heartIcon } from '/lab/kit/art/heart.js';
import { flowFor, states, modelFor } from './model.js?v=7';

const blue = '#254dff', red = '#b3261e';
const vessel = (n, y=110) => `<g data-part="vessel"><rect x="30" y="${y}" width="270" height="60" rx="30" fill="#f3d9d4" stroke="${red}" stroke-width="3"/><path d="M48 ${y+30} H${48+210*flowFor(n)}" stroke="${blue}" stroke-width="7"/></g>${n ? `<path data-part="block" d="M145 ${y+2} q35 -5 50 0 l-8 ${n*48} q-20 8 -34 0Z" fill="#a34700"/>` : ''}`;
const muscle = (damage=0) => `<g data-part="muscle">${heartIcon({x:365,y:140,s:2.1}).svg}<path d="M350 150 q18 -15 34 0 l-3 25 q-15 10 -29 -1Z" fill="${red}" opacity="${damage}"/></g>`;
const clot = amount => `<g data-part="block">${[0,1,2,3,4].map((v)=>`<circle cx="${153+v*10}" cy="${133+(v%2)*10}" r="${amount*7}" fill="${red}"/>`).join('')}</g><g data-part="fibrin" stroke="#6b3fa0" stroke-width="2" opacity="${amount}"><path d="M150 122 l48 31 M150 151 l48 -30 M158 120 l20 35"/></g>`;
function picture(kind,t=1,custom) {
 const changing=['angina','nstemi','stemi','drugs','reperfusion'].includes(kind);
 let n=custom ?? ({flow:0,plaque:.32,clot:.5,ischemia:.65,injury:.8,angina:.55,nstemi:.7,stemi:1,drugs:.5,reperfusion:.15}[kind] ?? 0);
 if(changing) n=kind==='reperfusion' ? (t<.5 ? lerp(0,.85,t*2) : lerp(.85,.15,(t-.5)*2)) : lerp(0,n,t);
 let body='';
 if(kind==='ecg') body=`${text(240,40,'A raised ST segment','lg')}<g data-part="signal"><path d="M35 165 h70 l12 -20 15 40 14 -65 15 45 h45 l15 -25 h60 l15 25 h120" fill="none" stroke="${blue}" stroke-width="4"/><path d="M190 165 H315" stroke="#8a8f84" stroke-dasharray="6 5"/>${text(250,125,'ST segment raised','sm')}</g>`;
 else if(kind==='troponin') body=`${text(240,40,'Injured muscle releases troponin','lg')}${muscle(.8)}${arrowTo(300,145,180,145,blue,4)}<g data-part="signal">${[0,1,2,3].map(i=>`<circle cx="${100+i*24}" cy="${145+i%2*20}" r="7" fill="${blue}"/>`).join('')}</g>${text(120,215,'Troponin in blood','sm')}`;
 else if(kind==='causes') body=`${text(240,45,'Troponin signals injury','lg')}${muscle(.7)}${arrowTo(280,145,155,145,blue,4)}${text(115,130,'Injury has','sm')}${text(115,155,'many causes','sm')}`;
 else if(kind==='drugs') {
  const branch=(y,amount)=>`<g transform="translate(0 ${y})">${vessel(amount)}${clot(amount)}${ghost(`<rect x="25" y="105" width="280" height="70" rx="35" fill="none" stroke="#53584d" stroke-width="2" stroke-dasharray="6 5"/>`)}</g>`;
  body = `${text(240,35,'Clot growth after treatment','sm')}${text(45,65,'Dashed: normal vessel','xs','start')}${text(350,105,'Untreated','sm')}${branch(-25,.25+.65*t)}${text(350,200,'Antithrombotic','sm')}${branch(70,.25+.2*t)}${text(240,280,'Treated: slower clot growth →','sm')}`;
 } else if(kind==='reperfusion') {
  const recovery=Math.max(0,(t-.5)*2), injury=Math.min(1,t*2);
  body=`${vessel(n)}<g data-part="muscle">${heartIcon({x:365,y:140,s:2.1}).svg}<circle cx="350" cy="145" r="16" fill="${recovery ? '#2c6a2c' : '#a34700'}" opacity="${injury}"/><circle cx="385" cy="155" r="13" fill="${red}" opacity="${injury}"/></g>${injury > 0 ? text(365,225,recovery > .5 ? 'Living tissue saved' : 'Living tissue threatened','xs') : ''}${injury > 0 ? text(365,250,recovery > 0 ? 'Dead tissue stays dead' : 'Tissue injury develops','xs') : ''}${text(165,235,t > .5 ? 'Blockage opens; flow returns' : t > 0 ? 'Blockage develops' : 'Normal flow','sm')}${text(240,280,t > .5 ? 'Flow restored →' : 'Injury develops →','sm')}`;
 } else {
  body = `${vessel(n)}${muscle((kind==='injury'?1:kind==='nstemi'?.55*t:kind==='stemi'?.9*t:0))}`;
  if(['clot','ischemia','injury','angina','nstemi','stemi'].includes(kind)) body+=clot(changing?t:1);
  if(kind==='flow') body+=text(165,85,'Coronary artery','sm')+text(365,235,'Heart muscle','sm');
  if(kind==='plaque') body+=text(145,95,'Ruptured plaque','sm');
  if(kind==='clot') body+=text(170,210,'Platelets + fibrin strands','sm');
  if(kind==='injury') body+=text(365,235,'Dead muscle','sm');
  if(kind==='ischemia') body+=text(365,235,'Less oxygen','sm');
  if(kind==='nstemi' || kind==='stemi') {
   const rise=kind==='stemi' ? 18*t : 0;
   body+=`<g data-part="signal"><path d="M35 250 h45 l8 -8 8 16 8 -28 8 20 h20 l8 -${rise} h35 l8 ${rise} h35" fill="none" stroke="${blue}" stroke-width="3"/><path d="M135 250 h42" stroke="#8a8f84" stroke-dasharray="4 3"/>${text(330,250,kind==='stemi'?'ST elevation':'No ST elevation','xs')}</g>`;
  }
  if(changing) {
   const labels={angina:'Flow decreases',nstemi:'Injury increases',stemi:'Injury increases',drugs:'Clot growth slows',reperfusion:'Flow restored'};
   
   if(kind==='reperfusion') body+=text(240,235,'Blockage opens; flow returns','sm');
   body+=text(240,280,`${labels[kind]} →`,'sm');
  }
 }
 if(changing && kind!=='drugs') body+=ghost(`<rect x="25" y="105" width="280" height="70" rx="35" fill="none" stroke="#53584d" stroke-width="2" stroke-dasharray="6 5"/>${kind!=='drugs' ? '<ellipse cx="365" cy="140" rx="65" ry="70" fill="none" stroke="#53584d" stroke-width="2" stroke-dasharray="6 5"/>' : ''}`)+text(45,92,'Normal vessel','xs','start');
 const labels = {flow:'A coronary artery carries blood to heart muscle.', plaque:'A ruptured plaque narrows a coronary artery.', clot:'Platelets and fibrin form a clot in a coronary artery.', ischemia:'Reduced coronary flow delivers less oxygen to heart muscle.', injury:'Prolonged ischemia can cause heart muscle death.', ecg:'An ECG trace shows a raised ST segment.', troponin:'Injured heart muscle releases troponin into blood.', causes:'Heart muscle injury has many possible causes.', angina:'Reduced flow causes ischemia without muscle death.', nstemi:'Reduced flow causes heart muscle injury without ST elevation.', stemi:'Severely reduced flow causes heart muscle injury with ST elevation.', drugs:'Antithrombotic drugs restrain further clot growth.', reperfusion:'Opening a blockage restores flow, saving threatened living tissue while dead tissue remains dead.'};
 return svg(labels[kind],body,{h:310});
}
const kinds=['flow','plaque','clot','ischemia','injury','ecg','troponin','causes','angina','nstemi','stemi','drugs','reperfusion'];
const scenes={}; for(const kind of kinds) scenes[kind]=['angina','nstemi','stemi','drugs','reperfusion'].includes(kind)?{duration:1800,render:t=>picture(kind,t)}:()=>picture(kind);
scenes.ecg=()=>picture('ecg');
scenes.troponin=()=>picture('troponin');
scenes.causes=()=>picture('causes');
const $=s=>document.querySelector(s);
async function load(){
 try {
  const response=await fetch('./clinical-values.json'); if(!response.ok)throw Error(); const data=await response.json(), v=data.values[0];
  $('#reference').textContent=data.disclaimer;
  $('#clinical-state').innerHTML=data.states.map(s=>`<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');
  $('#values').innerHTML=`<div class="value-row" data-cv="${esc(v.id)}"><div><h3>${esc(v.label)}</h3><div class="reading"></div><div class="status"></div><div class="direction"></div></div><div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="Upper reference limit and illustrative model marker"><path class="track" d="M20 23 H380"/><rect class="band" x="20" y="12" width="${v.high/v.scaleMax*360}" height="22"/><line class="marker" y1="4" y2="42"/></svg><div class="key">Upper reference limit: ${v.high} ${esc(v.unit)}. Blue line: illustrative model.</div></div><p class="citation">“${esc(v.excerpt)}” ${esc(v.where)}. ${esc(data.sources[v.source])}</p><p>${esc(v.note)}</p></div>`;
  $('#sources').innerHTML=Object.values(data.sources).map(source=>`<li>${esc(source)}</li>`).join('');
  const explore=()=>{const id=$('#clinical-state').value, st=data.states.find(x=>x.id===id), n=Number($('#blockage').value), value=modelFor(states[id],n/100)[v.modelKey], row=$('[data-cv="troponin"]'), x=20+value/v.scaleMax*360; row.querySelector('.reading').textContent=`Model: ${value} ${v.unit}`; row.querySelector('.status').textContent=value>v.high?'Outside reference range: above upper limit':'At or below upper reference limit'; row.querySelector('.direction').textContent=({up:'↑ Increased with injury history',none:'↔ No change from injury',down:'↓ Decreased'})[st.shifts.troponin] || 'Illustrative baseline'; row.querySelector('.marker').setAttribute('x1',x);row.querySelector('.marker').setAttribute('x2',x); $('#blockage-out').textContent=`${n}%`;$('#explore-visual').innerHTML=picture('flow',1,n/100);$('#model-results').textContent=`Illustrative relative flow: ${Math.round(flowFor(n/100)*100)}% of model baseline. Illustrative later troponin: ${value} ${v.unit}; the selected state represents injury history.`;};
  const update=()=>{const id=$('#clinical-state').value, st=data.states.find(x=>x.id===id), m=states[id]; $('#state-summary').textContent=`${st.summary} “${st.excerpt}” ${st.where}. ${data.sources[st.source]}${(st.evidence||[]).map(e=>` “${e.excerpt}” ${e.where}. ${data.sources[e.source]}`).join('')}`; $('#blockage').value=Math.round(m.obstruction*100); explore();};
  $('#clinical-state').addEventListener('change',update);$('#blockage').addEventListener('input',explore);$('#reset').addEventListener('click',()=>{$('#clinical-state').value='baseline';update();});update();
 }catch(e){$('#reference').textContent='Reference data could not be loaded.';}
}
lesson({scenes,before:load});
