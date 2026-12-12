// Meridian Run. This file wires the pieces together: it builds the world in a fixed order (the scenery draws from
// one seeded random sequence, so the order keeps the city the same), runs the garage and the race screens, turns
// keys and taps into input, and draws each frame from the race's state.
//
//   engine.js          renderer, scene, camera, sky       maps/meridian-bay.js  the circuit and the city
//   materials.js       shared materials                   ui/studio.js          the garage backdrop
//   vehicles/cars.js   the cars and their stats           ui/garage.js          choosing and dressing a car
//   sim/body.js        a vehicle's place in the world     sim/course.js         gates, laps and standings
//   sim/road-car.js    the street-car controller          sim/rivals.js         the rival drivers
//   sim/race.js        a race in fixed steps              ui/minimap.js         the map in the corner
//   audio.js           engine sound and the radio
import {T,$,pi,sin,cos,min,max} from './lib.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {renderer,scene,cam} from './engine.js'
import * as meridianBay from './maps/meridian-bay.js'
import * as studioScene from './ui/studio.js'
import {buildFleet} from './vehicles/cars.js'
import {setup as setupGarage} from './ui/garage.js'
import {minimap} from './ui/minimap.js'
import {race as newRace,STEP} from './sim/race.js'
import {audio,beep,sound,setMix,radio,retune} from './audio.js'
MeshoptDecoder.ready.then(()=>{
const world=new T.Group(),studio=new T.Group()
const track=meridianBay.build(world)
$('length').textContent=(track.length/1000).toFixed(2)+' KM   /   '+track.laps+' LAPS   /   8 DRIVERS'
const {pad}=studioScene.build(studio)
scene.add(world,studio)
const garage=setupGarage(buildFleet(scene))
const drawMap=minimap(track)
$('authors').onclick=()=>$('credits').showModal(); $('close').onclick=()=>$('credits').close()
let orbit=0,drag=null
renderer.domElement.onpointerdown=e=>{if(state==='garage'){drag=e.clientX;renderer.domElement.setPointerCapture(e.pointerId)}}
renderer.domElement.onpointermove=e=>{if(drag!==null){orbit+=(e.clientX-drag)*.009;drag=e.clientX}}
renderer.domElement.onlostpointercapture=()=>drag=null
let state='garage',keys={},view=0,mix=0,run=null,spare=0
// Controls panel: the same list for keyboard and touch, reachable from every screen. Opening it mid-race pauses.
function help(){if(state==='race')pause();$('controls').showModal()}
$('help').onclick=help;$('shut').onclick=()=>$('controls').close()
// Cameras: chase, close, and the driver's eye, which rides with the car and turns with it.
const views=['Chase cam','Close cam','Driver cam']
function look(i=(view+1)%3){view=i;$('view').textContent=views[i];try{localStorage.vbView=i}catch{}}
try{look(views[localStorage.vbView]?+localStorage.vbView:0)}catch{look(0)}
$('view').onclick=()=>look()
const mixes=['Sound on','Music only','Sound off']
function level(i){mix=i;$('sound').textContent=mixes[i];try{localStorage.vbSound=i}catch{}setMix(i)}
try{level(mixes[localStorage.vbSound]?+localStorage.vbSound:0)}catch{level(0)}
$('sound').onclick=()=>level((mix+1)%3)
const cues={count:()=>beep(440,.15),go:()=>beep(880,.6),lap:()=>beep(990,.55),wall:()=>beep(72,.27,'sawtooth'),rival:()=>beep(88,.17,'square')}
function place(c,d,x,yaw=0){let {p,a}=track.at(d,x);c.o.position.copy(p);c.o.rotation.y=a+yaw}
function fmt(t){return Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')}
// Best race time. The first release kept it under another key; that one is still read so no record is lost.
let best=Infinity;try{best=Number(localStorage.vbBest)||Number(localStorage.afterglowBest)||Infinity}catch{}
function mode(m){
state=m;keys={};let home=m==='garage',done=m==='done',paused=m==='paused',{bots}=garage
studio.visible=home;world.visible=!home; $('garage').hidden=$('brand').hidden=!home;$('hud').hidden=$('stats').hidden=home;$('pause').hidden=home||done||paused;$('view').hidden=home;$('overlay').hidden=!paused&&!done
bots.forEach(c=>{c.o.visible=!home;c.flames.forEach(f=>f.visible=false)})
if(done||paused){const {rank,clock,splits}=run;$('title').textContent=done?(rank===1?'VICTORY':'P'+rank+' / 8'):'PAUSED';$('info').textContent=track.name.toUpperCase()+'  /  '+fmt(clock);$('resume').textContent=done?'Race again':'Resume';$('restart').hidden=done;$('result').textContent=done?splits.map((s,i)=>'Lap '+(i+1)+'   '+fmt(s)).join('     •     ')+'     •     Best race   '+fmt(best):'Space to drift   •   Shift for nitro   •   C to switch camera'}
sound()
}
function start(){
audio();document.activeElement?.blur()
run=newRace(track,garage.hero,garage.bots,k=>cues[k]?.());spare=0
mode('race');beep(420)
}
function pause(){if(state==='race')mode('paused');else if(state==='paused')mode('race')}
$('start').onclick=$('restart').onclick=start;$('pause').onclick=pause;$('resume').onclick=()=>state==='done'?start():pause();$('back').onclick=()=>mode('garage')
onkeydown=e=>{
if(e.target.matches?.('select,input')||document.querySelector('dialog[open]'))return
if(state==='garage'&&['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();garage.choose(garage.hero.id+(e.code==='ArrowLeft'?-1:1));return}
if(['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.repeat)return
if(e.code==='Enter')state==='paused'?pause():start()
if(e.code==='Escape'||e.code==='KeyP')pause()
if(e.code==='KeyR'&&state!=='garage')start()
if(e.code==='KeyC')look()
if(e.code==='KeyH'||e.code==='Slash')help()
if(e.code==='KeyM')retune()
keys[e.code]=1}
onkeyup=e=>keys[e.code]=0
onblur=()=>{if(state==='race')pause();keys={}}
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.key]=1};b.onlostpointercapture=()=>keys[b.dataset.key]=0})
const input=()=>({gas:!!(keys.KeyW||keys.ArrowUp),brake:!!(keys.KeyS||keys.ArrowDown),turn:(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0),drift:!!keys.Space,nos:!!(keys.ShiftLeft||keys.ShiftRight)})
mode('garage')
const seat=new T.Vector3()
// One frame of the race: run as many fixed steps as the time since the last frame holds, then draw the cars part
// way between their last two steps, so motion stays smooth at any refresh rate.
function tick(dt){
const {hero,bots}=garage,p=run.player,controls=input()
spare+=dt
while(spare>=STEP&&!run.done){run.step(controls);spare-=STEP}
if(run.done){best=min(best,run.clock);try{localStorage.vbBest=best}catch{}$('time').textContent=fmt(run.clock);$('pos').innerHTML=run.rank+'<em> / 8</em>';mode('done');return}
const k=spare/STEP,mid=(a,b)=>a+(b-a)*k,d=mid(p.pd,p.d),x=mid(p.px,p.x),v=p.v,{drift,nos}=p,count=run.count
place(hero,d,x,p.yawOffset);hero.wheels.forEach(w=>w.rotation.x-=v*dt/.39)
hero.lights.forEach(l=>l.scale.set(controls.brake?2.6:1.25,controls.brake?1.2:.48,1));hero.flames.forEach(f=>f.visible=nos)
bots.forEach(c=>{place(c,mid(c.pd,c.d),mid(c.px,c.x));c.wheels.forEach(w=>w.rotation.x-=dt*c.v/.4);c.flames.forEach(f=>f.visible=!!c.burst)})
if(view===2){hero.o.updateMatrixWorld();cam.position.copy(hero.o.localToWorld(seat.set(0,1.04,-.9)));cam.lookAt(hero.o.localToWorld(seat.set(0,.86,-40)))}
else{cam.position.copy(track.at(d-(view?4.7:7.65),x*.91,view?1.64:3.15).p);cam.lookAt(track.at(d+9,x*.8,1.05).p)}
$('center').textContent=count>0?Math.min(3,Math.ceil(count)):count>-.78?'GO!':''
$('hint').hidden=count<-5
cam.fov=[56,65,72][view]+v*.13+(nos?6:0)+(cam.aspect<1?14:0);cam.updateProjectionMatrix()
$('pos').innerHTML=run.rank+'<em> / 8</em>';$('lap').innerHTML=min(run.splits.length+1,run.laps)+'<em> / '+run.laps+'</em>';$('time').textContent=fmt(run.clock);$('km').textContent=Math.round(v*3.6);$('gear').textContent='G '+(1+Math.floor(v/15));$('fill').style.width=p.boost+'%';$('nitro').textContent=nos?'BOOST':drift?'DRIFT +':'NITRO'
drawMap(bots.map(c=>c.body.pos),hero.o.position,hero.o.rotation.y)
sound({live:state==='race'&&!mix,throttle:controls.gas,v,pitch:hero.pitch,drift,nos,slide:p.slide})
}
let last=performance.now()
function frame(t){
let dt=min(.1,(t-last)/1000);last=t;radio()
if(state==='garage'){
const {hero}=garage
hero.o.position.set(0,0,0);hero.o.rotation.y=orbit-.932+.056*sin(t*.00025);pad.rotation.z=hero.o.rotation.y+pi/2;hero.flames.forEach(f=>f.visible=false)
let portrait=cam.aspect<1
cam.fov=portrait?48:32;cam.updateProjectionMatrix()
let r=portrait?6.14/max(.34,cam.aspect):max(8.3,15.4/cam.aspect),offset=portrait?0:1.24
cam.position.set(offset,portrait?2.6:2.19,-r);cam.lookAt(offset,portrait?1.46:1.015,0)
}else if(state==='race')tick(dt)
renderer.render(scene,cam);requestAnimationFrame(frame)}
requestAnimationFrame(frame)
// For tests and tools: the race in progress and the garage.
window.meridian={get race(){return run},garage,get state(){return state}}
})
