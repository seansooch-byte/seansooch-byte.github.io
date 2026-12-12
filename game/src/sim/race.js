// A race: the countdown, the clock, the player's controller, the rivals, laps and standings. It has no page and no
// pictures: main.js feeds it input and draws what it says, and the tests drive it directly. It runs in fixed steps
// (STEP seconds), whatever the screen's frame rate, so a race plays the same on every machine. 60 steps a second
// matches the game as it shipped on a 60 Hz screen; before, a faster screen meant smaller steps and a slightly
// different race (up to 3% in lap time).
import {min} from '../lib.js'
import {roadCar} from './road-car.js'
import {gridRivals,stepRivals} from './rivals.js'
import {roadCourse} from './course.js'
export const STEP=1/60
// track: the map's track(); hero and bots: car handles (top, power, grip, ...); sfx(kind): sound cues.
export function race(track,hero,bots,sfx=()=>{}){
  const course=roadCourse(track),L=track.length
  const player=roadCar(hero,track)
  player.bump=()=>sfx('wall')
  const r={track,course,player,bots,laps:track.laps,clock:0,count:3,splits:[],lastLap:0,rank:bots.length+1,done:false,steps:0}
  player.reset(-28,2.3);course.place(player.body,-28)
  gridRivals(bots,hero);bots.forEach(c=>{const {p,a}=track.at(c.d,c.x);c.body.pos.copy(p);course.place(c.body,c.d)})
  // input: {gas, brake, turn, drift, nos}, as booleans and turn in -1..1.
  r.step=(input,dt=STEP)=>{
    if(r.done)return
    r.steps++
    const prev=r.count;r.count-=dt
    if(prev>0&&Math.ceil(prev)!==Math.ceil(r.count)&&prev<3)sfx(r.count>0?'count':'go')
    if(r.count>0){player.pd=player.d;player.px=player.x;bots.forEach(c=>{c.pd=c.d;c.px=c.x});return}
    r.clock+=dt
    player.step(input,dt)
    stepRivals(bots,player,dt,track,()=>sfx('rival'))
    course.track(player.body);bots.forEach(c=>course.track(c.body))
    r.rank=1+bots.filter(c=>c.body.progress>player.body.progress).length
    if(player.body.progress>=(r.splits.length+1)*L){r.splits.push(r.clock-r.lastLap);r.lastLap=r.clock;sfx('lap')
      if(r.splits.length===r.laps)r.done=true}
  }
  return r
}
