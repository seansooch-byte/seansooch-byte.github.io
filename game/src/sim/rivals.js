// The rivals. They race by the player's rules: the same cruising ceiling (83% of top speed, weighted toward the
// player's car so any choice of car is a fair fight), the same thrust curve, nitrous in bursts on the straights, a
// corner speed set by their grip, and braking for the bends ahead. Grid order gives a small skill spread; a rival far
// ahead of the player eases off and one far behind presses on, so the pack stays in reach. They go round a slower
// car, the player's included. Each rival keeps its place on the road (d, x) and publishes a world-space body.
import {abs,min,max,sin,clamp} from '../lib.js'
import {body,orient} from './body.js'
export function gridRivals(bots,hero){
  bots.forEach((c,i)=>{c.body??=body();c.d=c.pd=-4-Math.floor(i/2)*8;c.x=c.px=i%2?2.3:-2.3;c.v=c.hit=c.dodge=0;c.nos=-3-i;c.pace=(hero.top*.8+c.top*.2)*.83})
}
// player is the road car; bump(kind) is called when a rival knocks into it.
export function stepRivals(bots,player,dt,map,bump){
  const {at,length:L}=map
  for(const c of bots){
    c.pd=c.d;c.px=c.x
    let skill=1-c.i*.015-clamp((c.d-player.d)/1500,-.05,.09),limit=1e3
    for(let look=10;look<=130;look+=30)limit=min(limit,Math.sqrt(594*c.grip/(abs(sin(at(c.d+look+9).a-at(c.d+look).a))+1e-4)+36*look))
    c.nos-=dt;if(c.nos<-8-c.i&&limit>c.pace*1.25)c.nos=2.4
    let burst=c.burst=c.nos>0,target=min(limit,c.pace*skill*(burst?1.17:1))
    let slow=[...bots,player].find(o=>o!==c&&o.d>c.d&&o.d-c.d<10&&abs(o.x-c.x)<2.4)
    if(slow){c.dodge=2.5;c.side=clamp(slow.x+(slow.x>0?-4.7:4.7),-6.8,6.8);target=min(target,slow.v+2)}
    c.dodge-=dt
    c.v+=clamp(target-c.v,-26*dt,max(2,c.power-.176*c.v+(burst?22:0))*dt)
    c.d+=c.v*dt;c.hit-=dt
    c.x+=clamp((c.dodge>0?c.side:(c.i%2?2.65:-2.65)+sin(c.d*.014+c.i)*1.8)-c.x,-dt*4,dt*4)
    let delta=c.d-player.d-Math.round((c.d-player.d)/L)*L
    if(abs(delta)<4.25&&abs(c.x-player.x)<2.08&&c.hit<=0){
      c.hit=.65;let dir=player.x>c.x?1:-1;player.slide=dir*7;player.x=clamp(c.x+dir*2.1,-7.5,7.5);player.v*=.86;bump?.('rival')}
    const {p,a}=at(c.d,c.x);c.body.pos.copy(p);orient(c.body,a);c.body.speed=c.v
  }
}
