// Plays whole races without a page, at the fixed step, and checks them against the game as it shipped.
// The reference below is the shipped race loop, copied as it was (one frame at a time at 60 frames a second, the
// player and the rivals keeping their place as distance along the road). Both are driven by the same autopilot.
// Run: node test/run.mjs
import {track as meridian} from '../src/maps/meridian-bay.js'
import {fleet} from '../src/vehicles/cars.js'
import {race,STEP} from '../src/sim/race.js'
import {abs,min,max,sin,clamp} from '../src/lib.js'
const T=meridian(),L=T.length,at=T.at
const handle=(id,i)=>{const [,,,top,power,grip]=fleet[id];return {id,i,top:top/3.6,power,grip}}
// Keep to the middle of the road, lean into bends, nitro on the straights, drift through the tight ones.
function autopilot(c){
  const bend=sin(at(c.d+40).a-at(c.d).a)
  return {gas:true,brake:false,turn:clamp(-c.x/2.5-c.slide/8+bend*3,-1,1),drift:abs(bend)>.35&&c.v>40,nos:abs(bend)<.05&&c.boost>30}}
function reference(heroId){
  const hero=handle(heroId),bots=fleet.map((_,i)=>i).filter(i=>i!==heroId).slice(0,7).map(handle)
  let d=-28,x=2.3,v=0,steer=0,slide=0,clock=0,lastLap=0,cool=0,boost=100,rank=8,count=3,splits=[]
  bots.forEach((c,i)=>{c.i=i;c.d=-4-Math.floor(i/2)*8;c.x=i%2?2.3:-2.3;c.v=c.hit=c.dodge=0;c.nos=-3-i;c.pace=(hero.top*.8+c.top*.2)*.83})
  const dt=1/60
  for(let f=0;f<60*400;f++){
    const pilot=autopilot({d,x,v,slide,boost}),gas=pilot.gas,brake=pilot.brake,turn=pilot.turn
    let drift=pilot.drift&&v>15&&turn,nos=pilot.nos&&gas&&boost>0&&count<=0
    count-=dt
    if(count<=0){
      clock+=dt;cool-=dt
      let curve=sin(at(d+9).a-at(d).a)/9
      v=clamp(v+dt*((gas?hero.power-.176*v:-4-v*.06)-(brake?31:0)+(nos?22:0)-(drift?6:0)-(!nos&&v>hero.top*.83?24:0)),0,hero.top)
      boost=clamp(boost+dt*(nos?-31:drift?24:4),0,100)
      steer+=(turn-steer)*min(1,dt*9)
      slide+=((steer*(drift?21:14)+curve*v*v/hero.grip*(drift?.085:.16))*min(1,v/14)-slide)*min(1,dt*(drift?4:8*hero.grip))
      x+=slide*dt
      if(abs(x)>7.55){if(cool<=0){v*=.69;cool=.65}x=Math.sign(x)*7.5;slide*=-.44;v=max(0,v-dt*24)}
      d+=v*dt
      for(let c of bots){
        let skill=1-c.i*.015-clamp((c.d-d)/1500,-.05,.09),limit=1e3
        for(let look=10;look<=130;look+=30)limit=min(limit,Math.sqrt(594*c.grip/(abs(sin(at(c.d+look+9).a-at(c.d+look).a))+1e-4)+36*look))
        c.nos-=dt;if(c.nos<-8-c.i&&limit>c.pace*1.25)c.nos=2.4
        let burst=c.nos>0,target=min(limit,c.pace*skill*(burst?1.17:1))
        let slow=[...bots,{d,x,v}].find(o=>o!==c&&o.d>c.d&&o.d-c.d<10&&abs(o.x-c.x)<2.4)
        if(slow){c.dodge=2.5;c.side=clamp(slow.x+(slow.x>0?-4.7:4.7),-6.8,6.8);target=min(target,slow.v+2)}
        c.dodge-=dt
        c.v+=clamp(target-c.v,-26*dt,max(2,c.power-.176*c.v+(burst?22:0))*dt)
        c.d+=c.v*dt;c.hit-=dt
        c.x+=clamp((c.dodge>0?c.side:(c.i%2?2.65:-2.65)+sin(c.d*.014+c.i)*1.8)-c.x,-dt*4,dt*4)
        let delta=c.d-d-Math.round((c.d-d)/L)*L
        if(abs(delta)<4.25&&abs(c.x-x)<2.08&&c.hit<=0){c.hit=.65;let dir=x>c.x?1:-1;slide=dir*7;x=clamp(c.x+dir*2.1,-7.5,7.5);v*=.86}
      }
      rank=1+bots.filter(c=>c.d>d).length
      if(d>=(splits.length+1)*L){splits.push(clock-lastLap);lastLap=clock;if(splits.length===2)return {clock,rank,splits}}
    }
  }
}
function current(heroId,dt=STEP){
  const hero=handle(heroId),bots=fleet.map((_,i)=>i).filter(i=>i!==heroId).slice(0,7).map(handle)
  const r=race(T,hero,bots)
  while(!r.done&&r.steps<400/dt)r.step(autopilot(r.player),dt)
  // The course's view must agree with the road's: progress round the lap matches distance along it.
  const drift=abs(r.player.body.progress-r.player.d)
  return {clock:r.clock,rank:r.rank,splits:r.splits,drift}
}
let failed=0
const check=(ok,msg)=>{console.log((ok?'ok   ':'FAIL ')+msg);if(!ok)failed++}
for(const id of [0,3,7,9,10]){
  const a=reference(id),b=current(id),same=b
  // Standings now come from the course (world position against the gates), not road distance, so a photo finish
  // inside half a metre can go either way: the time must match exactly, the place within one.
  check(abs(same.clock-a.clock)<1e-6&&abs(same.rank-a.rank)<=1,`${fleet[id][1]}: the same race as the shipped game (${same.clock.toFixed(3)} s P${same.rank} vs ${a.clock.toFixed(3)} s P${a.rank})`)
  const gap=abs(a.clock-b.clock)/a.clock
  check(a&&b.splits.length===2,`${fleet[id][1]}: finishes 2 laps (shipped ${a.clock.toFixed(2)} s P${a.rank}, now ${b.clock.toFixed(2)} s P${b.rank})`)
  check(gap<.01,`${fleet[id][1]}: race time within 1% of the shipped game (${(gap*100).toFixed(2)}%)`)
  check(abs(a.rank-b.rank)<=1,`${fleet[id][1]}: finishing place within one of the shipped game`)
  check(b.drift<1,`${fleet[id][1]}: course progress tracks road distance (off by ${b.drift.toFixed(2)} m)`)
}
// The course on its own: a body driven backwards over the line loses a lap, forwards gains one.
{
  const r=race(T,handle(0),[]),b=r.player.body
  const drive=(from,to)=>{for(let k=0;k<=200;k++){b.pos.copy(at(from+(to-from)*k/200,3).p);r.course.track(b)}}
  r.course.place(b,-28);drive(-28,2*L+30);const fwd=b.progress
  drive(2*L+30,L-40);const back=b.progress
  check(abs(fwd-(2*L+30))<.5&&abs(back-(L-40))<.5,`course: laps counted both ways over the line (${fwd.toFixed(1)} of ${(2*L+30).toFixed(1)}, ${back.toFixed(1)} of ${(L-40).toFixed(1)})`)
}
console.log(failed?failed+' failed':'all passed');process.exit(failed?1:0)
