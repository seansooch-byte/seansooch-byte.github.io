// A course is an ordered loop of gates placed in a map. Lap counting, race position and progress round the lap are
// worked out from a vehicle's world position against the gates, never from how the vehicle moves, so a road race,
// an air race and a time trial can all share this code. Gates for a road course sit on the centre line; an air
// course can give each gate its own height and size.
import {T} from '../lib.js'
const tmp=new T.Vector3()
// map.at(d) gives the centre line; spacing is the distance between gates in metres.
export function roadCourse(map,{spacing=10,laps=map.laps,height=0,halfWidth=map.roadHalfWidth}={}){
  const length=map.length,count=Math.round(length/spacing),gates=[]
  for(let i=0;i<count;i++){
    const d=i*length/count,{p,a}=map.at(d,0,height)
    gates.push({d,p,a,fwd:new T.Vector3(-Math.sin(a),0,-Math.cos(a)),halfWidth})}
  return course(gates,length,laps)
}
export function course(gates,length,laps){
  const n=gates.length
  // Distance along the lap from gate i to a point, measured along that gate's heading.
  const along=(i,pos)=>gates[i].d+tmp.subVectors(pos,gates[i].p).dot(gates[i].fwd)
  const gap=(i,pos)=>gates[i].p.distanceToSquared(pos)
  function nearest(pos,from,reach){
    let best=from,bd=Infinity
    for(let k=-reach;k<=reach;k++){const i=((from+k)%n+n)%n,dd=gap(i,pos);if(dd<bd){bd=dd;best=i}}
    return best}
  return {gates,length,laps,
    // Puts a body on the course at distance d (negative is behind the start line, on the last lap's end).
    place(b,d){b.lap=Math.floor(d/length);const r=d-b.lap*length;b.gate=Math.round(r/length*n)%n;b.progress=d},
    // Updates b.gate, b.lap and b.progress from b.pos. Searches a few gates either side of the last one, so a body
    // must not jump more than a few gates in one step (at 10 m spacing and 120 steps a second, 4,000+ km/h).
    track(b){
      const prev=b.gate,i=nearest(b.pos,prev,4)
      if(i<prev-n/2)b.lap++;else if(i>prev+n/2)b.lap--
      b.gate=i;b.progress=b.lap*length+along(i,b.pos)
      return b.progress},
    // A full re-search, for a body placed anywhere (a respawn, the start of free roam).
    find(b){let bd=Infinity;for(let i=0;i<n;i++){const dd=gap(i,b.pos);if(dd<bd){bd=dd;b.gate=i}}b.progress=b.lap*length+along(b.gate,b.pos);return b.progress}}
}
