import { lesson } from '/lab/kit/kit.js';
import { svg, text, lerp, esc } from '/lab/kit/draw.js';
import { P } from '/lab/kit/art/core.js';

const $ = s => document.querySelector(s);
let cv;
const normal = { size: 0.35, core: 0.35, cap: 13, tear: 0, clot: 0 };
const states = {
 artery: {size:0,core:0,cap:0,tear:0,clot:0}, lining:{size:0,core:0,cap:0,tear:0,clot:0},
 ldl:{size:0.08,core:0.08,cap:0,tear:0,clot:0}, immune:{size:0.13,core:0.12,cap:0,tear:0,clot:0},
 foam:{size:0.22,core:0.22,cap:2,tear:0,clot:0}, core:{size:0.55,core:0.58,cap:7,tear:0,clot:0},
 cap:normal, clot:{size:0.6,core:0.8,cap:4,tear:1,clot:1},
 stable:{size:0.55,core:0.43,cap:15,tear:0,clot:0}, vulnerable:{size:0.55,core:0.85,cap:4,tear:0,clot:0},
 rupture:{size:0.55,core:0.85,cap:4,tear:1,clot:1}, statin:{size:0.3,core:0.18,cap:13,tear:0,clot:0},
 antiplatelet:{size:0.55,core:0.85,cap:4,tear:1,clot:0.38}
};
const interpolate = (a,b,t) => Object.fromEntries(Object.keys(a).map(k=>[k,lerp(a[k],b[k],t)]));
function picture(s, label, ghost=false, stage='', stageLabel='') {
 const y=244-s.size*105, cy=258-s.size*36, rx=25+s.core*65, ry=s.tear>0.5 ? cy-y-3 : 7+s.core*35;
 const capPath = `M80 244 C130 244 150 ${y} 240 ${y} C330 ${y} 350 244 400 244`;
 const split1 = `M80 244 C130 244 150 ${y} 220 ${y}`;
 const split2 = `M260 ${y} C330 ${y} 350 244 400 244`;
 const core = s.core>0.02 ? `<ellipse data-part="core" cx="240" cy="${cy}" rx="${rx}" ry="${ry}" fill="#e7b454" stroke="#9d6b2f" stroke-width="2"/>` : '';
 const cap = s.tear>0.5 ? `<path data-part="cap" d="${split1}" fill="none" stroke="#e8d5b1" stroke-width="${Math.max(3,s.cap)}"/><path data-part="cap" d="${split2}" fill="none" stroke="#e8d5b1" stroke-width="${Math.max(3,s.cap)}"/>` : `<path data-part="cap" d="${capPath}" fill="none" stroke="#e8d5b1" stroke-width="${Math.max(2,s.cap)}"/>`;
 const clot = s.clot>0 ? `<path data-part="clot" d="M220 ${y+4} Q210 ${y-10-s.clot*35} 240 ${y-12-s.clot*55} Q270 ${y-10-s.clot*35} 260 ${y+4} Z" fill="#9a555f" stroke="#743c47" stroke-width="2"/>` : '';
 const dots = stage==='immune'||stage==='foam' ? `<circle data-part="immune-cells" cx="190" cy="253" r="10" fill="#cfb2ce" stroke="#715070"/><circle data-part="foam-cells" cx="240" cy="253" r="12" fill="#e9cc82" stroke="#9d6b2f"/><circle cx="236" cy="251" r="3" fill="#c58e45"/><circle cx="244" cy="256" r="3" fill="#c58e45"/>` : '';
 const g = ghost ? `<path d="M80 244 C130 244 150 ${244-normal.size*105} 240 ${244-normal.size*105} C330 ${244-normal.size*105} 350 244 400 244" fill="none" stroke="#8a8f84" stroke-width="3" stroke-dasharray="7 5" data-ghost="normal"/>` : '';
 return svg(label, `<rect x="50" y="76" width="380" height="210" rx="15" fill="${P.ui.paper}"/><path data-part="artery-wall" d="M60 82 H420 V118 H60 Z M60 244 H420 V280 H60 Z" fill="#d99585" stroke="#80584d" stroke-width="2"/><rect data-part="lumen" x="60" y="118" width="360" height="126" fill="#f5ded7"/><path data-part="lining" d="M60 118 H420" stroke="#b67369" stroke-width="4"/><path data-part="plaque" d="M80 244 C130 244 150 ${y} 240 ${y} C330 ${y} 350 244 400 244 Z" fill="#efd7aa" stroke="#a68465" stroke-width="1.5"/>${core}${cap}${clot}${dots}${g}<circle data-part="ldl" cx="115" cy="211" r="7" fill="#e3ac4f" stroke="#9d6b2f"/><ellipse cx="110" cy="158" rx="13" ry="7" fill="#d56d62" stroke="#9e423c"/><ellipse cx="345" cy="165" rx="13" ry="7" fill="#d56d62" stroke="#9e423c"/>${text(62,42,'Blood flows →','sm','start')}${text(62,320,stageLabel || 'Artery wall and blood passage','sm','start')}`, {h:340});
}
const descriptions = {stable:'↑ thick cap covers core',vulnerable:'↓ cap thins; core enlarges',rupture:'↑ clot grows at the tear',statin:'↓ plaque lipid over time',antiplatelet:'↑ clot grows less'};
const changes = ['stable','vulnerable','rupture','statin','antiplatelet'];
const scenes={};
for (const [kind,s] of Object.entries(states)) {
 const label=`A lengthwise cut through an artery shows ${kind}: blood flows above the artery wall and the plaque, cap and any clot appear within it.`;
 if(changes.includes(kind)) {
   const start = kind==='antiplatelet' ? {...states.rupture,clot:0} : kind==='rupture' ? states.vulnerable : normal;
   scenes[kind]={duration:3200,render:t=>{
     const state=interpolate(start,s,t);
     if(kind==='rupture') {
       state.tear=Math.min(1,t*2);
       state.clot=Math.max(0,(t-0.5)*2)*s.clot;
     }
     return picture(state,label,true,kind,descriptions[kind]);
   }};
 } else scenes[kind]=()=>picture(s,label,false,kind,kind==='immune'?'Immune cells enter the wall':kind==='foam'?'Fat-filled cells collect':'');
}
function update(){
 if(!cv)return;
 const type=$('#plaque-type').value, size=+$('#size').value/100, drug=$('#treatment').value;
 const core=(type==='stable'?0.28:0.65)+size*0.3;
 const state={size:0.15+size*0.55,core:core*(drug==='statin'?0.6:1),cap:type==='stable'?15:4,tear:0,clot:0};
 const ldl=drug==='statin'?cv.modelBaseline.statinLdl:cv.modelBaseline.ldl;
 $('#explore-visual').innerHTML=picture(state,'An artery section showing the selected plaque size, cap thickness and lipid core.',true);
 $('#size-out').textContent=`${Math.round(size*100)}%`;
 $('#model-results').textContent=`Illustrative plaque size: ${Math.round(size*100)}%. Relative core size: ${Math.round(state.core*100)}. LDL: ${ldl} ${cv.values[0].unit}.`;
 $('#clinical-state').value=drug;
 const st=cv.states.find(x=>x.id===drug),v=cv.values[0];
 $('#state-summary').textContent=`${st.summary} Evidence: “${st.excerpt}” (${st.where}, ${st.source}).`;
 const row=$('[data-cv="ldl"]');
 row.querySelector('.reading').textContent=`${ldl} ${v.unit}`;
 row.querySelector('.status').textContent=ldl>=v.high?'Above optimal':'Within optimal';
 row.querySelector('.direction').textContent=drug==='statin'?'↓ Expected to fall':'↔ Baseline';
 const x=20+ldl/v.scaleMax*360; row.querySelector('.marker').setAttribute('x1',x);row.querySelector('.marker').setAttribute('x2',x);
}
async function load(){
 try {
  const res=await fetch('./clinical-values.json'); if(!res.ok)throw Error('Unable to load references'); cv=await res.json();
  $('#disclaimer').textContent=cv.disclaimer;
  $('#clinical-state').innerHTML=cv.states.map(s=>`<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');
  $('#value-rows').innerHTML=cv.values.map(v=>`<div class="value-row" data-cv="${esc(v.id)}"><div><h3>${esc(v.label)}</h3><div class="reading"></div><div class="status"></div><div class="direction"></div></div><div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="Optimal LDL category shown as a band and the model as a moving marker"><path class="track" d="M20 23 H380"/><rect class="band" x="${20+v.low/v.scaleMax*360}" y="12" width="${(v.high-v.low)/v.scaleMax*360}" height="22"/><line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key">Optimal: less than ${v.high} ${esc(v.unit)}. Blue line: teaching model.</div></div><div class="citation">“${esc(v.excerpt)}” ${esc(v.where)} [${esc(v.source)}]</div></div>`).join('');
  $('#sources').innerHTML=Object.entries(cv.sources).map(([id,s])=>`<li>[${esc(id)}] ${esc(s)}</li>`).join('');
  for(const id of ['plaque-type','size','treatment']) $('#'+id).addEventListener('input',update);
  $('#clinical-state').addEventListener('change',e=>{$('#treatment').value=e.target.value;update();});
  update();
 } catch(e){$('#load-error').hidden=false;$('#load-error').textContent='Reference data could not be loaded.';}
}
lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
