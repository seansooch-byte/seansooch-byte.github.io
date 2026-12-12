// The garage studio: a painted bay at dusk behind a mirrored plaza, a turntable shadow and three palms.
import {T,V,pi,sin,cos,rand,mesh,box,tex} from '../lib.js'
import {Reflector,shader,dark,alloy} from '../materials.js'
export function build(studio){
let vista=tex(3072,1152,(c,w,h)=>{
let g=c.createLinearGradient(0,0,0,h)
for(let [k,col] of [[0,'#090e26'],[.37,'#1e1748'],[.63,'#682565'],[.83,'#fb5164'],[.86,'#fc865c'],[1,'#281d3f']])g.addColorStop(k,col)
c.fillStyle=g;c.fillRect(0,0,w,h)
g=c.createRadialGradient(1140,867,0,1140,867,650)
g.addColorStop(0,'#ffbb85');g.addColorStop(.27,'#ff41656d');g.addColorStop(1,'#ff256000');c.fillStyle=g;c.fillRect(0,0,w,h)
for(let i=0;i<460;i++){c.fillStyle='#ffc2c509';c.fillRect(rand()*w,600+rand()*299,220*rand(),rand()*5)}
for(let j=0;j<3;j++){c.fillStyle=['#7d3965','#48244e','#321d40'][j];c.beginPath();c.moveTo(0,1000)
for(let x=0;x<w;x+=6)c.lineTo(x,890+23*j+21*sin(.009*x+j)+8*sin(.021*x+j)+rand()*4)
c.lineTo(w,1000);c.fill()}
c.fillStyle='#241c39';c.fillRect(0,951,w,h)
for(let j=0;j<4800;j++){c.fillStyle=j%3?'#999bff12':'#ff799019';c.fillRect(rand()*w,951+rand()*200,rand()*46,1+rand()*2)}
for(let j=0;j<900;j++){c.fillStyle='#ff997528';c.fillRect(1140+(rand()-.5)*240,951+rand()*200,rand()*53,1.3)}
function hotel(x,y,a,b){
c.fillStyle='#181931';c.fillRect(x,y,a,b)
for(let i=0;i<b;i+=19){
for(let u=0;u<a-9;u+=11){
c.fillStyle=['#34304a','#9ca0bd','#ffe2b8','#545477','#252640','#efb386','#201e35'][Math.floor(rand()*7)]
c.fillRect(x+u+1,y+i+4,9,14)}
c.fillStyle='#121224';c.fillRect(x-4,y+i,a+8,5)
c.fillStyle='#efa0bd';c.fillRect(x-4,y+i,a+8,1)
}}
for(let j=0;j<15;j++){let ht=123+rand()*290;hotel(j<7?1500+j*108:790-(j-7)*110,966-ht,93+rand()*50,ht)}
for(let [x,y,s] of [[988,990,51],[1261,973,35],[835,979,28]]){
c.fillStyle='#b4a4c0';c.beginPath();c.moveTo(x,y);c.lineTo(x+s*.38,y-s);c.lineTo(x+s*.38,y);c.fill();c.fillStyle='#eee3de';c.fillRect(x-3,y+3,s*.71,3)}
})
let wall=mesh(studio,new T.PlaneGeometry(110,41.25),new T.MeshBasicMaterial({map:vista,fog:false}),-10.5,14.66,37);wall.rotation.y=pi
let pad=mesh(studio,new T.PlaneGeometry(5.6,3.09),new T.MeshBasicMaterial({transparent:true,map:tex(256,128,c=>{c.shadowColor='black';c.shadowBlur=14;c.fillStyle='black';c.fillRect(26,26,204,76)}),opacity:.88,depthWrite:false}),0,.026,0);pad.rotation.x=-pi/2
let plaza=new Reflector(new T.PlaneGeometry(44,27),{textureWidth:1024,textureHeight:620,multisample:0,shader});plaza.rotation.x=-pi/2;plaza.position.z=-3;studio.add(plaza)
for(let x=-20;x<=20;x+=2)box(studio,alloy,x,.261,10,.033,.57,.04)
box(studio,alloy,0,.55,10,44,.041,.06)
for(let x of [-9.4,5,8.6]){
let y=5.2+rand()*1.6
box(studio,dark,x,y/2,8,.17,y,.17)
for(let k=0;k<20;k++){
let a=k*2.399,b=rand()*1.84-.65,l=1.85+rand()*1.45
let pts=Array.from({length:13},(_,i)=>{let t=i/12;return new V(x+l*t*cos(a),y+t*b*2-2.23*t*t,8+l*t*sin(a))})
mesh(studio,new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.041,4,false),dark)
for(let i=1;i<12;i++)for(let s of [-1,1]){
let p=pts[i],length=.52*sin(i*pi/12)
let leaf=box(studio,dark,p.x+s*sin(a)*length*.31,p.y-length*.32,p.z-s*cos(a)*length*.31,.119,.032,length)
leaf.rotation.set(-.77*s,-a,0,'YXZ')
}}}
return {pad}
}
