// The garage: pick a car, and paint and dress it. The chosen car is the hero; the next seven are its rivals.
import {$,clamp,tex} from '../lib.js'
import {colors} from '../materials.js'
import {fleet} from '../vehicles/cars.js'
let cars,hero,bots,pick
export const garage={get hero(){return hero},get bots(){return bots},get cars(){return cars},choose:i=>pick(i)}
export function setup(all){
cars=all
fleet.forEach(([make,name],i)=>$('list').add(new Option(String(i+1).padStart(2,'0')+'   '+make+' '+name,i)))
// Designs. Every vehicle carries one: paint, finish, decal, decal color, race number, rims and wing. The garage edits
// the chosen vehicle's, each change is drawn at once and saved, and rivals race in whatever they were last given.
const swatches=['Solar orange','Pearl','Acid lime','Lagoon','Iris','Guava','Graphite','Rosso','Taxi yellow','Bayside blue'],finishes=['Gloss','Matte','Pearl'],decals=['No decal','Twin stripes','Offset stripe','Side flash','Race number'],rimSets=[['Onyx',0x737585],['Bronze',0xefad51],['Silver',0xe6f4ff]]
let designs={};try{designs=JSON.parse(localStorage.vbDesigns||'{}')}catch{}
if(!designs||typeof designs!=='object')designs={}
const design=c=>designs[c.id]={paint:colors[fleet[c.id][2]],finish:0,decal:0,ink:'',number:c.id+1,rims:0,wing:true,...designs[c.id]}
const numeral=n=>tex(128,128,c=>{c.fillStyle='#000';c.fillRect(0,0,128,128);c.fillStyle='#fff';c.font='italic 900 84px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(n,61,68,104)})
function dress(c){
let g=design(c),u=c.paint.uniforms,p=c.paint.color.set(g.paint)
u.finish.value=g.finish;u.decal.value=g.decal;u.ink.value.set(g.ink||(.2126*p.r+.7152*p.g+.0722*p.b>.3?'#08080e':'#f2f2f7'))
if(c.number!==g.number){u.plate.value?.dispose();u.plate.value=numeral(c.number=g.number)}
c.rim.color.set((rimSets[g.rims]||rimSets[0])[1]);c.aero.visible=g.wing
if(c!==hero)return
$('wing').textContent=g.wing?'Wing on':'Wing off';$('rims').textContent=(rimSets[g.rims]||rimSets[0])[0]+' rims';$('finish').textContent=finishes[g.finish]+' finish';$('decal').textContent=decals[g.decal]
$('ink').value='#'+u.ink.value.getHexString();$('number').value=g.number;$('custom').value=g.paint
let pick=colors.indexOf(g.paint);[...$('paints').children].forEach((b,i)=>b.classList.toggle('chosen',i===(pick<0?colors.length:pick)))
$('paint').textContent='Paint   /   '+(swatches[pick]||'Custom '+g.paint.toUpperCase())
}
function edit(change){change(design(hero));dress(hero);try{localStorage.vbDesigns=JSON.stringify(designs)}catch{}}
function choose(i){
i=(i+cars.length)%cars.length
cars.forEach(c=>c.o.visible=false)
hero=cars[i];dress(hero);hero.o.visible=true;hero.lights.forEach(l=>l.scale.set(1.18,.5,1))
bots=cars.filter(c=>c!==hero).slice(0,7);bots.forEach((c,i)=>c.i=i)
$('list').value=i;try{localStorage.vbCar=i}catch{}
let [make,name,ci,top,power,grip]=fleet[i]
$('maker').textContent=make+'   /   '+String(i+1).padStart(2,'0')+' OF 11'
$('model').textContent=(i===1?'McLaren P1 GTR':name).toUpperCase()
$('spec').textContent=top+' KM/H  •  '+(grip>1.09?'GRIP':grip<.96?'DRIFT':power>=22?'SPRINT':'SPEED')+' BUILD'
$('tune').innerHTML=['Speed','Launch','Grip'].map((label,j)=>'<div>'+label+'<span><u style="width:'+Math.round([top/402,power/25,grip/1.18][j]*100)+'%"></u></span></div>').join('')
}
colors.forEach((col,i)=>{let b=document.createElement('button');b.style.background=col;b.title=swatches[i];$('paints').append(b);b.onclick=()=>edit(g=>g.paint=col)})
$('paints').append(Object.assign(document.createElement('input'),{type:'color',id:'custom',title:'Any color'}))
$('custom').oninput=e=>edit(g=>g.paint=e.target.value);$('ink').oninput=e=>edit(g=>g.ink=e.target.value)
$('number').oninput=e=>edit(g=>g.number=clamp(Math.round(+e.target.value)||0,0,99));$('number').onkeydown=e=>{if(e.code==='Enter')e.target.blur()}
$('wing').onclick=()=>edit(g=>g.wing=!g.wing);$('rims').onclick=()=>edit(g=>g.rims=(g.rims+1)%rimSets.length)
$('finish').onclick=()=>edit(g=>g.finish=(g.finish+1)%finishes.length);$('decal').onclick=()=>edit(g=>g.decal=(g.decal+1)%decals.length)
cars.forEach(dress)
let first=0;try{first=+localStorage.vbCar||0}catch{}
choose(fleet[first]?first:0)
$('prev').onclick=()=>choose(hero.id-1);$('next').onclick=()=>choose(hero.id+1);$('list').onchange=e=>{choose(+e.target.value);e.target.blur()}
pick=choose
return garage
}
