// Minimap: the whole circuit, north up, scaled from the track's own bounds so it always fills its panel.
// The circuit (road, bridge in cyan, tunnel in grey, start line in lime) is painted once; each frame adds the rivals as
// dots and the player as an arrow that points the way the car is facing. Vehicles are drawn from their world
// position, so anything with a body (a car, a jet) shows up the same way.
import {T,$,pi,sin,cos} from '../lib.js'
export function minimap(track){
const {at,length:L,path,stretches:{BRIDGE,TUNNEL}}=track
const chart=$('map'),map=chart.getContext('2d'),circuit=document.createElement('canvas')
const span=new T.Box3().setFromPoints(path.getSpacedPoints(360)),inset=34,zoom=(chart.width-inset*2)/(span.max.x-span.min.x)
chart.height=circuit.height=Math.round((span.max.z-span.min.z)*zoom+inset*2);circuit.width=chart.width
const spot=p=>[inset+(p.x-span.min.x)*zoom,inset+(p.z-span.min.z)*zoom]
function point(d){let {p,a}=at(d);return [...spot(p),a]}
{
let c=circuit.getContext('2d'),stretch=(from,to)=>{let l=new Path2D();for(let i=0;i<=360;i++){let [u,w]=point(from+(to-from)*i/360);l.lineTo(u,w)}return l}
let lap=stretch(0,L),[u,w,a]=point(0)
c.lineJoin='round'
for(let [width,color,l] of [[19,'#070818',lap],[10,'#eef0fb',lap],[10,'#55eeff',stretch(...BRIDGE)],[10,'#8388ad',stretch(...TUNNEL)]]){c.lineWidth=width;c.strokeStyle=color;c.stroke(l)}
c.lineCap='round'
for(let [width,color] of [[11,'#070818'],[6,'#e1ff44']]){c.beginPath();c.moveTo(u-cos(a)*15,w+sin(a)*15);c.lineTo(u+cos(a)*15,w-sin(a)*15);c.lineWidth=width;c.strokeStyle=color;c.stroke()}
}
// others: world positions of the rivals; me: the player's position and heading (radians about y).
return function draw(others,me,heading){
map.clearRect(0,0,chart.width,chart.height);map.drawImage(circuit,0,0)
map.lineJoin='round';map.strokeStyle='#070818'
for(let p of others){let [u,w]=spot(p);map.beginPath();map.arc(u,w,7,0,pi*2);map.fillStyle='#ff427b';map.lineWidth=3;map.fill();map.stroke()}
let [u,w]=spot(me)
map.save();map.translate(u,w);map.rotate(-heading)
map.beginPath();map.arc(0,0,25,0,pi*2);map.fillStyle='#e1ff4433';map.fill()
map.beginPath();map.moveTo(0,-19);map.lineTo(13,14);map.lineTo(0,7);map.lineTo(-13,14);map.closePath();map.fillStyle='#e1ff44';map.lineWidth=4;map.stroke();map.fill()
map.restore()}
}
