// The street-car controller. A car drives on the map's road: it keeps its own place as distance along the centre
// line (d) and offset across it (x), with the handling tuned for that, and publishes a world-space body each step.
// The numbers are the ones the game shipped with, so the cars drive exactly as they did.
import {abs,min,max,sin,clamp} from '../lib.js'
import {body,orient} from './body.js'
export const WALL=7.5
export function roadCar(spec,map){
  const c={spec,map,body:body(),d:0,x:0,v:0,steer:0,slide:0,boost:100,cool:0,yawOffset:0,drift:false,nos:false,bump:null,
    // The previous step's place, for drawing between steps.
    pd:0,px:0}
  c.reset=(d,x)=>{Object.assign(c,{d,x,pd:d,px:x,v:0,steer:0,slide:0,boost:100,cool:0,yawOffset:0,drift:false,nos:false});publish(c)}
  // input: {gas, brake, turn (-1..1), drift, nos}. Returns nothing; sounds are reported through c.bump.
  c.step=(input,dt)=>{
    const {gas,brake,turn}=input,hero=c.spec,at=c.map.at
    c.pd=c.d;c.px=c.x;c.cool-=dt
    const drift=c.drift=!!(input.drift&&c.v>15&&turn),nos=c.nos=!!(input.nos&&gas&&c.boost>0)
    const curve=sin(at(c.d+9).a-at(c.d).a)/9
    c.v=clamp(c.v+dt*((gas?hero.power-.176*c.v:-4-c.v*.06)-(brake?31:0)+(nos?22:0)-(drift?6:0)-(!nos&&c.v>hero.top*.83?24:0)),0,hero.top)
    c.boost=clamp(c.boost+dt*(nos?-31:drift?24:4),0,100)
    c.steer+=(turn-c.steer)*min(1,dt*9)
    c.slide+=((c.steer*(drift?21:14)+curve*c.v*c.v/hero.grip*(drift?.085:.16))*min(1,c.v/14)-c.slide)*min(1,dt*(drift?4:8*hero.grip))
    c.x+=c.slide*dt
    if(abs(c.x)>WALL+.05){if(c.cool<=0){c.v*=.69;c.cool=.65;c.bump?.('wall')}c.x=Math.sign(c.x)*WALL;c.slide*=-.44;c.v=max(0,c.v-dt*24)}
    c.d+=c.v*dt
    c.yawOffset=-c.steer*(drift?.42:.105)*min(c.v/15,1)
    publish(c)}
  return c
}
// Writes the car's world place: on the road surface, facing along it plus its steering angle.
export function publish(c){const {p,a}=c.map.at(c.d,c.x);c.body.pos.copy(p);orient(c.body,a+c.yawOffset);c.body.speed=c.v
  c.body.vel.set(-Math.sin(a),0,-Math.cos(a)).multiplyScalar(c.v)}
