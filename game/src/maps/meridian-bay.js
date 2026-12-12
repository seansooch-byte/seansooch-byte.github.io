// Meridian Bay, the first map. build() lays the circuit and the city round it into the group it is given and
// returns what a race needs to know about the map: its centre line as a closed spline, at(), which turns
// (distance along the road, offset across it, height) into a world position and heading, and its named stretches.
import {T,V,pi,sin,cos,abs,max,rand,flat,mesh,box,cube,tex} from '../lib.js'
import {Reflector,shader,white,dark,rail,neon,hot,lime,warm,leaf} from '../materials.js'
export const name='Meridian Bay',laps=2,roadHalfWidth=7.5
// The centre line, with no scenery: what the race, the course and the minimap need. Safe to call without a page.
export function track(){
let path=new T.CatmullRomCurve3([[0,0],[0,-180],[95,-306],[280,-320],[420,-440],[610,-345],[660,-138],[510,-36],[405,108],[573,275],[490,410],[270,375],[120,295],[0,195]].map(([x,z])=>new V(x,0,z)),true)
path.arcLengthDivisions=5000;const L=path.getLength()
function at(d,x=0,h=0){let t=((d/L)%1+1)%1,p=path.getPointAt(t),v=path.getTangentAt(t),a=Math.atan2(-v.x,-v.z);p.x+=cos(a)*x;p.z-=sin(a)*x;p.y=h;return {p,a}}
return {name,laps,roadHalfWidth,path,length:L,at,stretches:{MILE,BRIDGE,TUNNEL}}
}
const MILE=[470,900],BRIDGE=[940,1330],TUNNEL=[1570,1745],PIER=[BRIDGE[0]+100,BRIDGE[1]-100],within=(d,[from,to])=>d>from&&d<to
export function build(world,t=track()){
const {path,length:L,at}=t,N=Math.round(L/3)
const batches=new Map(),dummy=new T.Object3D()
function block(m,p,w,h,d,a=0,tilt=0,g=cube){let k=m.uuid+g.uuid;if(!batches.has(k))batches.set(k,{m,g,list:[]});dummy.position.copy(p);dummy.rotation.set(0,a,tilt,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();batches.get(k).list.push(dummy.matrix.clone())}
function palm(p){
let h=6+rand()*6;block(dark,p.clone().add(new V(0,h/2,0)),.32,h,.32)
for(let j=0;j<10;j++){let a=j*2.4,r=1.4+rand(),s=rand()*1.1-.55
for(let k=0;k<4;k++){let x=(k+.5)*r*.46;block(leaf,p.clone().add(new V(x*cos(a),h+x*s-.18*x*x,-x*sin(a))),r*.56,.14,.78-k*.15,a,Math.atan(s-.36*x))}}
}
let towers=Array.from({length:5},(_,i)=>new T.MeshBasicMaterial({map:tex(256,512,(c,w,h)=>{
c.fillStyle=['#242241','#131632','#29284a','#222243','#111931'][i];c.fillRect(0,0,w,h)
for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16){c.fillStyle=rand()<.55?'#353251':[ '#ffdeb0','#90d9ff','#fff2cb','#ff9a77'][Math.floor(rand()*4)];c.fillRect(x+2,y+3,12,9)}
})}))
function tower(p,h,w,a){let m=towers[Math.floor(rand()*5)];p.y=h/2-2;block(m,p,w,h,w,a);p.y+=h/2;block(rand()<.5?hot:neon,p,w+.1,.32,w+.1,a)}
// Meridian Bay. The circuit runs clockwise round a lagoon, on a ring of land with the open sea outside it.
// By distance from the start line: the Grid (downtown, start and finish), the Neon Mile (towers on both sides,
// a light gate every 45 m), the Bay Bridge (suspension, over the one gap in the land), the Harbor Tunnel (under a
// headland) and the seafront back to the Grid. Road, barriers, kerbs and corner boards run the whole lap.
// Anything a driver reads faces oncoming traffic: a block's +z face looks back down the road.
const land=flat(0x1b1a38),rock=flat(0x15142e),concrete=flat(0x25254a),cone=new T.ConeGeometry(1,1,7)
const centre=path.getSpacedPoints(450),clear=(p,r)=>centre.every(q=>(q.x-p.x)**2+(q.z-p.z)**2>r*r)
function board(w,h,words,ink){return new T.MeshBasicMaterial({map:tex(w,h,c=>{
c.fillStyle='#0d0e22';c.fillRect(0,0,w,h);c.strokeStyle=ink;c.lineWidth=h/22;c.strokeRect(h/16,h/16,w-h/8,h-h/8)
c.fillStyle=ink;c.font='italic 900 '+h*.5+'px Impact,Arial Black,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(words,w/2,h*.53,w-h*.5)})})}
const ads=[['NITRO+','#e1ff44'],['HOTEL LUMA','#ff427b'],['RADIO 88.8','#55eeff'],['APEX TIRE CO','#ffdc9b'],['MERIDIAN BAY','#ff427b'],['DRIFT CLUB','#55eeff']].map(([words,ink])=>board(512,256,words,ink))
function gantry(d,words,y=7.6){let {a}=at(d);for(let s of [-1,1])block(dark,at(d,s*10.6,y/2+.8).p,.45,y+1.6,.45,a)
block(dark,at(d,0,y+1.4).p,21.6,.5,.5,a);block(board(1024,176,words,'#e1ff44'),at(d,0,y).p,13.4,2.3,.34,a)}
// Main cable height over the deck: up from the anchorage to each pier top, sagging between the piers.
const cable=d=>d<PIER[0]?1.3+44.7*(max(0,d-BRIDGE[0])/100)**1.5:d>PIER[1]?1.3+44.7*(max(0,BRIDGE[1]-d)/100)**1.5:10+36*((2*d-PIER[0]-PIER[1])/(PIER[1]-PIER[0]))**2
let verts=[],ix=[]
for(let i=0;i<=N;i++){
let s=L/N,d=i*s,{a}=at(d),bridge=within(d,BRIDGE),tunnel=within(d,TUNNEL),open=!bridge&&!tunnel
for(let side of [-1,1]){
let P=(x,h)=>at(d,side*x,h).p
let p=P(10,0);verts.push(p.x,-p.z,0)
if(i===N)continue
block(rail,P(10,.37),.38,.85,3.7,a);block(i%4<2?white:rail,P(9.35,.012),.91,.022,3.6,a)
block(white,P(8.67,.014),.11,.02,3.6,a)
if(i%3===0)block(white,P(3,.015),.13,.02,3.5,a)
if(i%2===0)block(i%8?neon:hot,P(9.79,.61),.06,.1,2.9,a)
if(i%10===0&&!tunnel){block(dark,P(10.3,4),.18,8,.18,a);block(dark,P(9,8),2.8,.16,.26,a);block(white,P(8.5,7.9),1.8,.1,.25,a)}
let bend=sin(at(d+18).a-a)
if(bend*side>.115&&i%3===0){block(dark,P(9.9,1.72),.25,1.9,3,a)
// Corner boards stand on the outside of a bend; the chevron's tip leads in the direction of travel, so it points into the turn.
for(let q of [-1,1])block(lime,P(9.69,1.72+q*.32),1.09,.22,.12,a+pi/2,-q*.67)}
// Towers line the lagoon side all the way round, and the sea side only on the Mile and round the harbour.
let built=side===1||within(d,MILE)||d>1450&&d<2180
if(!bridge){
block(dark,P(13,-.092),6,.28,4.6,a)
if(i%2===0){let w=built?78:30;block(land,P(16+w/2,-.5),w,.5,24,a)}
if(side===1&&i%6===0&&(d<300||d>L-300)){
let h=10+i%5*1.8
block(towers[i%5],P(22,h*.5),11,h,16.8,a)
for(let j=0;j<h;j+=3.1){
block(dark,P(16.44,j+.27),1.14,.37,17.2,a)
block(j===0?warm:white,P(15.84,j+.13),.094,.075,17.1,a)}
}
}
// A billboard every 150 m, on alternate sides, with no palms planted in front of it.
let ad=open&&d>320&&d<L-320&&side===(i%100<50?1:-1)
if(open&&i%6===0&&!(ad&&i%50>6&&i%50<28))palm(P(13+rand()*3,0))
if(open&&i%10===0&&built){let w=16+rand()*10,q=P(38+rand()*24,0),h=20+rand()*82;if(clear(q,w*.71+12))tower(q,h,w,a)}
if(ad&&i%50===25){
for(let x of [12.6,20.4])block(dark,P(x,2.8),.34,5.6,.34,a)
block(dark,P(16.5,8),10.6,5.6,.3,a-side*.3);block(ads[(i-25)/50%ads.length],P(16.5,8),10,5,.42,a-side*.3)}
if(within(d,MILE)&&i%15===0)block(i%30?neon:hot,P(10.45,4.7),.24,9.4,.24,a)
if(bridge){
block(rail,P(10.6,-.62),1.3,1.2,3.7,a)
let h=cable(d),rise=cable(d+s)-h,mid=at(d+s/2,side*11.3,h+rise/2)
block(hot,mid.p,Math.hypot(s,rise)+.2,.36,.36,mid.a+pi/2,Math.atan2(rise,s))
if(i%2===0&&h>2.4)block(white,P(11.3,h/2+.6),.1,h-1.2,.1,a)
for(let pier of PIER)if(d<=pier&&d+s>pier){block(white,P(11.3,22.6),2.1,47.2,2.7,a);block(hot,P(10.2,23.4),.16,45.6,.16,a)}
}
if(tunnel){block(concrete,P(10.75,3.8),.7,7.6,3.9,a);block(neon,P(10.37,2.6),.06,.14,3.2,a)}
// The headland is built round the tube, never through it: a bluff either side up to the roof, the hill on top.
if(within(d,[TUNNEL[0]+5,TUNNEL[1]-5])&&i%2===0)block(rock,P(11.1+28,4),56,8.3,9,a)
}
if(i===N)continue
if(within(d,MILE)&&i%15===0)block(i%30?neon:hot,at(d,0,9.4).p,21.14,.24,.24,a)
if(bridge)for(let pier of PIER)if(d<=pier&&d+s>pier)for(let [y,h] of [[45.2,2],[29,1.3]])block(white,at(d,0,y).p,24.7,h,2.2,a)
if(tunnel){block(concrete,at(d,0,7.85).p,22.2,.5,3.9,a)
if(i%2===0)for(let x of [-4.6,4.6])block(warm,at(d,x,7.56).p,.9,.06,2.2,a)}
let j=i*2;ix.push(j,j+1,j+2,j+2,j+1,j+3)
}
for(let [d,face] of [[TUNNEL[0],-1],[TUNNEL[1],1]]){let {a}=at(d)
for(let x of [-11.9,11.9])block(concrete,at(d,x,4).p,2.6,8.2,1.8,a)
block(concrete,at(d,0,9.7).p,26.4,4,1.8,a);block(hot,at(d+face,0,7.62).p,21,.16,.1,a)}
block(board(1024,176,'HARBOR TUNNEL','#e1ff44'),at(TUNNEL[0]-1,0,9.7).p,13.4,2.3,.34,at(TUNNEL[0]).a)
for(let [d,x,r,h] of [[1657,0,60,52],[1626,-20,38,30],[1692,22,40,36]])block(rock,at(d,x,8+h/2).p,r,h,r,d,0,cone)
gantry(MILE[0]-40,'NEON MILE');gantry(BRIDGE[0]-70,'BAY BRIDGE');gantry(L-400,'FINISH   400 M')
for(let i=0;i<110;i++){let a=i*2.4;tower(new V(300+730*sin(a),0,720*cos(a)),40+rand()*130,24,a)}
for(let i=0;i<28;i++){let a=i*2.4;block(rail,new V(300+900*sin(a),-10,900*cos(a)),240,140+rand()*240,270,a,0,cone)}
const water=mesh(world,new T.PlaneGeometry(3000,3000),flat(0x393269),0,-1,0);water.rotation.x=-pi/2
for(let {m,g,list} of batches.values()){let inst=new T.InstancedMesh(g,m,list.length);list.forEach((mat,i)=>inst.setMatrixAt(i,mat));world.add(inst)}
let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(ix)
let road=new Reflector(geo,{textureWidth:768,textureHeight:448,multisample:0,shader});road.rotation.x=-pi/2;world.add(road)
let banner=new T.MeshBasicMaterial({map:tex(1024,128,c=>{c.fillStyle='#11132a';c.fillRect(0,0,1024,128);c.fillStyle='#e1ff44';c.font='italic 900 86px Arial';c.textAlign='center';c.fillText('///   VEHICLE BENCH   ///',512,95,980)})})
for(let s of [-1,1])box(world,dark,s*9.6,3,0,.5,6,.5)
box(world,banner,0,6,0,20,2.5,.4)
for(let i=0;i<36;i++)box(world,white,i*.5-8.75,.02,i%2*.5,.5,.025,.5)
return t
}
