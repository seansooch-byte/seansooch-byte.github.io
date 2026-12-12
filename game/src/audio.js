// Sound: the engine and effects, and the radio. Nothing plays until the first tap or key, as browsers require.
import {$,abs,min} from './lib.js'
let mix=0
// Sound mix: 0 everything, 1 music only, 2 silence.
export function setMix(i){mix=i;sound()}
// Sound. One master feeds two buses: effects, heard only in a race, and the radio. The Sound button steps through
// everything, music only, and silence. The engine is kept low and round: a triangle, a little saw for edge and a
// sine an octave down, through a gentle low-pass that opens with throttle and revs; revs climb through each gear and
// fall on the shift, as the gear readout does. Wind, tyre squeal and nitrous are one loop of noise through three
// soft band filters.
let ac,master,fx,music,voices,tone,engine,wind,squeal,jet,hiss
export function audio(){
if(ac){ac.resume();return}
ac=new AudioContext()
let out=ac.createDynamicsCompressor();out.connect(ac.destination)
master=ac.createGain();master.gain.value=mix>1?0:.7;master.connect(out)
fx=ac.createGain();fx.gain.value=0;fx.connect(master)
music=ac.createGain();music.gain.value=.55;music.connect(master)
tone=ac.createBiquadFilter();tone.type='lowpass';tone.Q.value=.8;tone.frequency.value=200
engine=ac.createGain();engine.gain.value=0;tone.connect(engine).connect(fx)
voices=[['triangle',1,.5],['sawtooth',1.004,.1],['sine',.5,.5]].map(([type,ratio,level])=>{let o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=40;g.gain.value=level;o.connect(g).connect(tone);o.start();return {o,ratio}})
hiss=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);let samples=hiss.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
let loop=ac.createBufferSource();loop.buffer=hiss;loop.loop=true;loop.start()
const band=(type,f,q)=>{let filter=ac.createBiquadFilter(),g=ac.createGain();filter.type=type;filter.frequency.value=f;filter.Q.value=q;g.gain.value=0;loop.connect(filter).connect(g).connect(fx);return g}
wind=band('lowpass',450,.4);squeal=band('bandpass',1250,2.5);jet=band('bandpass',850,.8)
if(station>=0)tune(station)
}
export function beep(f,dur=.16,type='sine'){if(!ac)return;let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(type==='sine'?.1:.05,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(master);o.start();o.stop(t+dur)}
// What the engine and effects should sound like this frame: live is false outside a race (effects fade out).
export function sound({live=false,throttle=0,v=0,pitch=1,drift=false,nos=false,slide=0}={}){player.muted=mix>1;if(!ac)return
let t=ac.currentTime
throttle=live&&throttle?1:0
let rev=v<1?throttle*.5:v%15/15,f=(40+rev*34+min(Math.floor(v/15),6)*5)*pitch
master.gain.setTargetAtTime(mix>1?0:.7,t,.03);fx.gain.setTargetAtTime(live?1:0,t,.05)
for(let {o,ratio} of voices)o.frequency.setTargetAtTime(f*ratio,t,.06)
tone.frequency.setTargetAtTime(170+rev*330+throttle*380,t,.09);engine.gain.setTargetAtTime(.05+.07*throttle+.03*rev,t,.09)
wind.gain.setTargetAtTime(min(.08,v*.001),t,.15);squeal.gain.setTargetAtTime(drift?.045:abs(slide)>9?.02:0,t,.08);jet.gain.setTargetAtTime(nos?.07:0,t,.08)}
// Radio. Its stations are the sound files the build finds in work/radio/ and lists in the page's #tracks: each plays
// from radio/ beside the page through one audio element, and the next follows when it ends. A build with no files
// falls back to the stations below, which are played live by the game's own synth voices (a tempo, four chords with
// the bass note first, and a bar of pattern for each part, scheduled a quarter of a second ahead) and start off.
const tracks=JSON.parse($('tracks').textContent),player=new Audio();player.volume=.6;player.preload='none'
const stations=[
{name:'Sunset 84',bpm:104,chords:[[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62]],kick:'x.......x.......',snare:'....x.......x...',hat:'x.x.x.x.x.x.x.x.',bass:'x.x.x.x.x.x.x.x.',arp:'1.2.3.2.1.2.3.2.',pad:1},
{name:'Night Drive',bpm:118,chords:[[38,62,65,69],[34,58,62,65],[43,55,58,62],[45,57,61,64]],kick:'x...x...x...x...',snare:'....x.......x...',hat:'..x...x...x...x.',bass:'xxxxxxxxxxxxxxxx',arp:'1323132313231323'},
{name:'Bay Bass',bpm:126,chords:[[36,60,63,67],[32,56,60,63],[39,58,63,67],[34,58,62,65]],kick:'x...x...x...x...',snare:'....x.......x..x',hat:'..x...x...x...xx',bass:'..x...x...x..x..',arp:'...1..2....3..2.',stab:'...x..x....x....'}]
const hz=note=>440*2**((note-69)/12)
function voice(type,f,t,dur,level,cutoff){let o=ac.createOscillator(),lp=ac.createBiquadFilter(),g=ac.createGain();o.type=type;o.frequency.value=f;lp.frequency.value=cutoff
g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(lp).connect(g).connect(music);o.start(t);o.stop(t+dur+.02)}
function thump(t){let o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.11);g.gain.setValueAtTime(.55,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g).connect(music);o.start(t);o.stop(t+.22)}
function splash(t,dur,type,f,level){let n=ac.createBufferSource(),bq=ac.createBiquadFilter(),g=ac.createGain();n.buffer=hiss;bq.type=type;bq.frequency.value=f;g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);n.connect(bq).connect(g).connect(music);n.start(t,Math.random());n.stop(t+dur+.02)}
function beat(s,i,t,len){let k=i%16,[root,...tones]=s.chords[i>>4]
if(s.kick[k]==='x')thump(t)
if(s.snare[k]==='x')splash(t,.13,'bandpass',1700,.22)
if(s.hat[k]==='x')splash(t,.035,'highpass',8000,.07)
if(s.bass[k]==='x')voice('sawtooth',hz(root),t,len*1.8,.17,380)
if(+s.arp[k])voice('square',hz(tones[s.arp[k]-1]+12),t,len*1.6,.035,2600)
if(s.pad&&!k)for(let note of tones)voice('sawtooth',hz(note),t,len*16,.022,750)
if(s.stab?.[k]==='x')for(let note of tones)voice('sawtooth',hz(note),t,len*1.3,.04,1700)}
let station=tracks.length?0:-1,step=0,due=0,dialSize=tracks.length||stations.length
try{let kept=localStorage.vbRadio;if(kept!=null&&kept!==''&&+kept>=-1&&+kept<dialSize)station=Math.round(+kept)}catch{}
export function radio(){if(!ac||tracks.length||station<0||ac.state!=='running')return
let s=stations[station],len=15/s.bpm
if(due<ac.currentTime)due=ac.currentTime+.06
while(due<ac.currentTime+.25){beat(s,step,due,len);step=(step+1)%(16*s.chords.length);due+=len}}
function tune(i){station=i;step=due=0;$('radio').textContent=i<0?'Radio off':'♪  '+(tracks.length?tracks[i][0]:stations[i].name);try{localStorage.vbRadio=i}catch{}
if(!tracks.length)return
if(i<0)player.pause();else{let src=new URL('radio/'+encodeURIComponent(tracks[i][1]),location.href).href;if(player.src!==src)player.src=src;if(ac)player.play().catch(()=>{})}}
export function retune(){audio();tune((station+2)%(dialSize+1)-1)}
player.onended=()=>tune((station+1)%tracks.length)
document.addEventListener('visibilitychange',()=>{if(document.hidden)player.pause();else if(ac&&station>=0)tune(station)})
tune(station);$('radio').onclick=retune;addEventListener('pointerdown',audio,{once:true})
$('synth').hidden=!!tracks.length
