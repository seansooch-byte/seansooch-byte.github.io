// The street cars: their stats, and two builders. detailed() unpacks a scanned mesh from the packed vehicle data;
// car() sculpts one from the profile numbers in the fleet table. Both return the same handle:
// {id, o, rim, aero, graphics, paint, wheels, flames, lights, ci, top, power, grip, pitch}.
import {T,V,pi,sin,cos,abs,min,max,clamp,flat,mesh,box,halo,glow} from '../lib.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {MeshoptDecoder as D} from 'meshoptimizer/decoder'
import data from '../../assets/vehicles.json'
import {tire,glass,steel,red,ice,colors,carbon,chrome,gold,rotor,lacquer,tint,alloy,rubber,voidMat} from '../materials.js'
let scene
export // model, variant, paint, boosted speed, thrust, grip, engine pitch, nose, tail, roof, windshield, roof start, roof end, hatch, belt, wing, wheel
const fleet=[
['Porsche','911 GT3 RS',1,322,21,1.18,1.13,.60,.88,1.39,-.91,-.22,.49,1.88,.86,1.39,10],
['McLaren','P1 GTR',0,353,22,1.04,1.26,.44,.87,1.21,-1.35,-.38,.33,1.44,.78,1.02,5],
['Lamborghini','Revuelto',2,368,21,1.01,1.43,.43,.94,1.16,-1.46,-.34,.44,1.31,.81,1.16,7],
['Nissan','GT-R R35',9,347,25,.96,.85,.79,1.03,1.46,-.75,-.09,.69,1.72,.98,1.29,6],
['Ferrari','F40',7,341,19,1.06,1.22,.52,.97,1.21,-1.18,-.26,.38,1.93,.83,1.32,5],
['Toyota','Supra MK4',4,338,24,.9,.94,.58,.97,1.37,-.68,.03,.74,1.77,.87,1.29,5],
['Audi','R8',6,344,22,1.14,1.33,.63,.91,1.29,-1.12,-.28,.49,1.51,.84,1.21,9],
['Ford','Mustang GT',8,316,23,.85,.68,.86,1.06,1.43,-.61,.07,.66,1.95,.96,1.13,5],
['Dodge','Viper',3,331,20,1.1,.76,.56,.95,1.28,-.49,.21,.81,1.74,.87,1.34,8],
['Bugatti','Chiron Sport',5,402,19,.94,.62,.65,.93,1.28,-1.17,-.31,.51,1.72,.84,1.1,10]
]
function car(id){
let [make,model,ci,top,power,grip,pitch,nose,tail,roof,base,front,rear,hatch,belt,wing,spokes]=fleet[id]
let o=new T.Group();scene.add(o);o.visible=false
let paint=lacquer(colors[ci]),accent=flat([0xff153b,0xff8400,0xc2ff00,0x66faff,0xffffff,0xff40ee,0x00faff,0xffbb11,0xffffff,0xff53ac][id]),wheels=[],flames=[],lights=[]
paint.roughness=.19;paint.metalness=.48
let rim=lacquer(0x484651,2)
let B=(m,x,y,z,w,h,d)=>box(o,m,x,y,z,w,h,d)
function bar(m,A,Z,w,h=w){let a=new V(...A),b=new V(...Z),mid=a.clone().lerp(b,.5);let part=B(m,mid.x,mid.y,mid.z,w,h,a.distanceTo(b)+.012);part.lookAt(b);return part}
function line(m,pts,w){for(let j=1;j<pts.length;j++)bar(m,pts[j-1],pts[j],w)}
function ell(m,x,y,z,w,h,d){let e=mesh(o,new T.SphereGeometry(1,22,14),m,x,y,z);e.scale.set(w,h,d);return e}
function ring(m,x,y,z,r,t){return mesh(o,new T.TorusGeometry(r,t,6,32),m,x,y,z)}
function skin(m,rows){
let g=new T.BufferGeometry(),idx=[],v=[],n=rows[0].length
rows.forEach((row,j)=>row.forEach(([x,y,z],i)=>{let k=v.length/3;v.push(x,y,z);if(i&&j)idx.push(k-n-1,k-1,k,k,k-n,k-n-1)}))
g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();m.side=T.DoubleSide;mesh(o,g,m)
}
let F=-2.33,R=2.22,axle=id===8?-1.55:-1.34
const mc=id===1,pors=id===0,sharp=[2,3,4,7].includes(id)
const f40=id===4,rev=id===2
if(f40){belt=.839;front=-.244;rear=.445;roof=1.178;tail=.934;wing=1.177;axle=-1.269;base=-1.149;nose=.453}
if(rev){base=-1.404;front=-.326;rear=.405;roof=1.133;tail=.95;wing=.975;nose=.435}
if(mc){nose=.422;belt=.774;tail=.91;roof=1.205;wing=1.105;front=-.32;rear=.35;hatch=1.62}
if(pors){belt=.857;nose=.52;roof=1.337;wing=1.19;front=-.12;rear=.45;hatch=1.95}
let aero=new T.Group(),graphics=new T.Group();o.add(aero,graphics)
function part(parent,fn){let k=o.children.length;fn();for(let child of o.children.slice(k))parent.add(child)}
function sweep(mat,pts,rad,steps=32){
mesh(o,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new V(...p))),steps,rad,6,false),mat)}
function samples(n,fn){return Array.from({length:n+1},(_,i)=>fn(i/n))}
let smooth=t=>t*t*(3-2*t),sat=x=>clamp(x,0,1)
function dims(z){
let t=(z-F)/(R-F),dz=min(abs(z-axle),abs(z-1.39)),f=Math.exp(-dz*dz*2.6),q=sat((z-F)/1.52)
let w=.957+.115*f+.033*smooth(t)-.135*(Math.pow(1-t,10)+Math.pow(t,11))
let y=nose+(belt-nose)*(1-(1-q)**1.57)+(tail-belt)*smooth(sat((z-.1)/2.12))
let e=y-.034+f*(.914-y)+(mc?.027:.017)*sin(t*pi*3)
e=max(e,.898-.48*max(0,dz-.19))
if(z<F+.8)e=nose+(e-nose)*smooth(sat((z-F)/.8))
let low=.147
if(dz<.446)low=.39+Math.sqrt(.446**2-dz**2)
else if(dz<.49)low=.147+.243*(1-smooth((dz-.446)/.044))
if(f40){
 w=.945+.061*f-.061*(1-t)**6-.023*t**10
 y=.462+.387*sat((z-F)/1.63)+.084*smooth(sat((z-.248)/1.455))
 e=Math.max(y,.887-.326*Math.max(0,dz-.24))-.156*(1-t)**14
}
if(rev){
 w=.937+.119*f+.051*t-.168*(1-t)**6
 y=.411+.39*sat((z-F)/1.55)+.13*smooth(sat(z/1.7))
 e=Math.max(y+.055,.888-.52*Math.max(0,dz-.274))
}
return {w,y,e,low}
}
function endZ(z,x){return z+x*x*(.254*Math.exp(-(z-F)*3.1)-.128*Math.exp((z-R)*3.1))}
function section(z,s,u){
let {w,y,e,low}=dims(z),k=sharp?.021:.045
let controls=[[0,y],[.32*w,y+.006],[.54*w,y+.22*(e-y)],[.79*w,e-.014],[.87*w,e],[.95*w,e-k],[.993*w,e-(e-low)*.27],[w,e-(e-low)*.45],[w*.978,e-(e-low)*.75],[w*.985,low+.011],[w*.957,low],[w*.82,low+.004]]
if(f40)controls=[[0,y],[.38*w,y],[.62*w,y+.25*(e-y)],[.79*w,e-.014],[.92*w,e],[.987*w,e-.033],[w,e-(e-low)*.25],[w,e-(e-low)*.46],[.996*w,e-(e-low)*.73],[.99*w,low+.017],[.97*w,low],[.777*w,low]]
if(rev)controls=[[0,y],[.28*w,y-.007],[.57*w,y+.22*(e-y)],[.818*w,e],[.904*w,e-.026],[.995*w,e-.09],[w,e-(e-low)*.25],[.98*w,e-(e-low)*.46],[.977*w,e-(e-low)*.73],[.99*w,low+.017],[.97*w,low],[.777*w,low]]
let i=min(controls.length-2,Math.floor(u)),t=u-i
function spline(a){let [p,q,r,b]=[-1,0,1,2].map(j=>controls[clamp(i+j,0,controls.length-1)][a]);return q+.5*t*(r-p+t*(2*p-5*q+4*r-b+t*(3*(q-r)+b-p)))}
let x=spline(0)
return [x*s,spline(1),endZ(z,x)]
}
let slices=samples(148,t=>F+(R-F)*t)
for(let z of [axle,1.39])for(let side of [-1,1])for(let d of [.442,.445,.446,.449,.454,.468,.481,.49])slices.push(z+side*d)
slices.sort((a,b)=>a-b)
for(let s of [-1,1]){
let rows=slices.map(z=>samples(33,u=>section(z,s,11*u)))
skin(paint,rows)
for(let z of [F,R]){
let edge=samples(27,t=>section(z,s,t*6.98))
skin(paint,[[section(z,s,6.98),section(z,s,8),section(z,s,9),section(z,s,10)],samples(3,t=>[s*dims(z).w*.865,.14,endZ(z,dims(z).w*.86)])])
skin(paint,samples(8,t=>edge.map(([x,y,d])=>[x*(1-.013*t),y*(1-t)+.137*t,d+(z===F?-1:1)*sin(pi*t)*.038])))
}
}
B(voidMat,0,.23,0,1.62,.204,4.05)
function roofline(z){
let t=sat((z-base)/(hatch-base)),q=z<front?sat((z-base)/(front-base)):z>rear?sat((hatch-z)/(hatch-rear)):1
let f=f40||rev?q*(1.135-.135*q):q*(1.54-.54*q)
return [belt-.047+(roof-belt)*f+.064*sin(pi*t),.815-.208*f,.787-.043*Math.cos(t*2*pi)]
}
function pane(z,s,u){
let [h,w,a]=roofline(z),k=sin(u*pi/2),l=1-cos(u*pi/2)
return [s*(w*k+.158*l*l),h-.078*l-.039*l**4,z+(1-k*k)*(-.18*Math.exp(-((z-base)**2)*1.5)+.118*Math.exp(-((z-hatch)**2)*2))]
}
for(let s of [-1,1]){
let A=(x,y,z)=>[s*x,y,z]
let zs=samples(55,u=>base+(hatch-base)*u)
skin(tint,zs.map(z=>samples(13,u=>pane(z,s,u))))
function side(z,u){
let [x,h,d]=pane(z,s,1),b=dims(z).y-.055
return [x*(1-u)+s*.85*u,h*(1-u)+b*u,d]}
skin(tint,zs.map(z=>samples(5,u=>side(z,u))))
skin(paint,zs.map(z=>[side(z,.94),A(.911,dims(z).e-.025,z),A(.848,dims(z).y-.19,z)]))
let trim=zs.map(z=>pane(z,s,.966))
sweep(paint,trim,pors?.034:.026,42)
sweep(alloy,samples(27,u=>side(base+.21+(hatch-base-.39)*u,.76)),.012)

skin(paint,samples(10,t=>samples(9,u=>{let z=rear-.028+t*(hatch-rear);let p=side(z,u);p[0]+=s*.012;p[2]+=.33*u*(1-t);return p})))
if(!mc&&id!==2)skin(paint,samples(15,t=>samples(11,u=>{let p=pane(front+(rear-front)*t,s,u*.88);p[1]+=.008;return p})))
let mz=base+.59
sweep(alloy,[A(.814,belt+.02,mz),A(.935,belt+.082,mz-.056),A(1.029,belt+.119,mz-.039)],.019)
ell(alloy,s*1.036,belt+.146,mz-.05,.128,.057,.082)
ell(tint,s*1.036,belt+.146,mz+.005,.106,.04,.025)
let skirt=samples(28,t=>{let z=axle+.48+(1.39-axle-.96)*t;return [A(dims(z).w*.944,.208,z),A(dims(z).w+.025,.129,z),A(dims(z).w+.017,.101,z),A(.79,.096,z)]})
skin(alloy,skirt)
if(f40){
function panel(z,h,x=.012){return A(dims(z).w+x,h,z)}
for(let j=0;j<3;j++)sweep(voidMat,[panel(1.79+.097*j,.599),panel(1.745+.097*j,.835)],.022,5)
for(let j=0;j<2;j++){
let y=.315+j*.259
skin(voidMat,samples(15,u=>{let z=.036+.765*u;return [panel(z,y+.078*u),panel(z,y+.102*u+.13*u**3)]}))
}
sweep(voidMat,samples(46,t=>panel(-.818+t*1.752,.452)),.014)
sweep(voidMat,samples(15,t=>panel(1.807+.35*t,.452)),.014)
sweep(voidMat,samples(11,t=>panel(-2.078+.375*t,.452)),.014)
sweep(alloy,[A(.695,1.198,.41),A(.816,.84,1.475)],.041)
for(let j=0;j<9;j++){let z=.56+.122*j,h=roofline(z)[0]
bar(alloy,A(0,h+.027,z),A(.583,h-.008,z),.054,.031)}
skin(paint,samples(14,t=>[A(.61,1.213-.306*t,.414+1.386*t),A(.865,.875,.463+1.337*t),A(.699,.833,.458+1.335*t)]))
}else if(rev){
let edge=[A(.99,.247,-.692),A(1.043,.164,.73),A(1.066,.766,.952),A(1.017,.651,.499)]
skin(voidMat,[[edge[0],edge[1]],[edge[3],edge[2]]])
bar(paint,A(.998,.229,-.641),A(1.037,.683,.59),.055,.061)
bar(alloy,A(1.058,.195,.711),A(1.092,.767,.96),.075,.05)
for(let j=0;j<5;j++){let z=.882+.15*j;bar(alloy,A(.137,.982,z),A(.532,1.023,z+.061),.081,.07)}
skin(alloy,[[A(.564,1.161,.47),A(.66,1.141,.45)],[A(.731,.924,1.918),A(.847,.887,1.79)]])
}else if([1,2,4,6,9].includes(id)){
function intake(t,u){
let z= -.776+1.65*t+.1*u*sin(t*pi)
let k=(sharp?min(1,4*t,6*(1-t)):sin(t*pi)**.67)
let a=.42+.285*t-.1*sin(pi*t)
let y=a+k*(u-.5)*(mc?.438:.354)
return A(dims(z).w*(1.003+.013*sin(pi*u)),y,z)}
skin(tint,samples(43,t=>samples(10,u=>intake(t,u))))
sweep(paint,samples(40,t=>intake(t,1)),.021)
sweep(alloy,samples(40,t=>intake(t,0)),.012)
}else{
sweep(alloy,[A(.986,belt-.123,.18),A(.991,belt-.117,.32)],.012,5)
}
part(graphics,()=>{skin(id===8?ice:alloy,slices.filter(z=>z<base).map(z=>[.15,.63].map(k=>{let p=section(z,s,k);p[1]+=.006;return p})))})
let top=tail-.104
let bumper=(x,y,r=.05)=>A(x,y,endZ(F,x)-r)
let diffuser=(x,y,r=.05)=>A(x,y,endZ(R,x)+r)
skin(voidMat,samples(24,t=>{let x=t*.842;return [bumper(x,.134),bumper(x,.31+(nose-.43)*.36+.032*cos(t*pi)-.16*t**6)]}))
sweep(alloy,samples(28,t=>bumper(t*.917,.118,.077)),.026)
function lens(z,u,up=.009){
let p=section(z,s,u);p[1]+=up;p[2]-=up*.59;return p}
if(f40){
let pt=(x,z,l=.009)=>{let {w}=dims(z),u=x/w
return lens(z,u<.38?u/.38:u<.62?1+(u-.38)/.24:u<.79?2+(u-.62)/.17:3+(u-.79)/.13,l)}
for(let z of [-2.301,-2.036]){
let len=z< -2.1?.216:.238
skin(z< -2.1?tint:alloy,samples(15,t=>samples(10,u=>pt(.507+.303*u,z+len*t))))
if(z>-2.1)skin(paint,samples(12,t=>samples(10,u=>pt(.515+.289*u,z+.009+(len-.018)*t,.014))))
else{for(let a of [.576,.709])ell(ice,...pt(a,-2.201,.024),.048,.018,.043)}
}
skin(tint,samples(13,t=>[pt(.197+t*.153,-1.604),pt(.24+t*.056,-1.306)]))
sweep(voidMat,samples(32,t=>bumper(.917*t,.414,.045)),.013)
for(let j=0;j<3;j++)sweep(alloy,samples(20,u=>bumper(.59*u,.18+.049*j,.065)),.009)
}else if(rev){
let A1=bumper(.21,.458,.045),A2=bumper(.672,.336,.071),A3=A(.993,.648,-1.811),A4=bumper(.822,.155,.079)
skin(voidMat,[[bumper(.286,.17,.075),A4],[A1,A3]])
let l=[A(.41,.501,-2.249),A(.69,.566,-2.13),A(.908,.662,-1.899)]
line(tint,l,.067);line(ice,l.map(([x,y,z])=>[x,y+.01,z-.043]),.015)
line(ice,[bumper(.263,.387,.081),A2,A(.984,.556,-1.895)],.019);line(ice,[A2,A4],.019)
bar(alloy,A(.022,.444,-2.305),A(.485,.763,-1.444),.014)
}else if(pors){
let circle=(a,r)=>lens(-2.009+.181*r*sin(a),3.18+1.015*r*cos(a),.012)
skin(tint,samples(42,t=>samples(8,u=>circle(t*2*pi,u))))
sweep(ice,samples(42,t=>circle(t*2*pi,.838)),.01,46)
for(let a=0;a<4;a++)ell(ice,...circle(pi*.25+pi*.5*a,.421),.019,.02,.018)
}else if(mc||id===5||id===8){
function lamp(t,u){
let z=F+.036+.351*t**2+.171*u*sin(t*pi)
return lens(z,1.57+2.67*t-.13*u*sin(pi*t),.011)}
skin(tint,samples(40,t=>samples(12,u=>lamp(t,u))))
sweep(ice,samples(32,t=>lamp(.05+t*.93,.85)),.012)
sweep(ice,samples(16,t=>lamp(.98-.26*t,.075)),.009)
sweep(alloy,samples(27,t=>lamp(.064+t*.92,0)),.009)
ell(ice,...lamp(.82,.49),.024,.017,.021)
}else{
let y=nose-.068
sweep(tint,samples(14,t=>bumper(.367+t*.46,y+.026*t,.029)),.042)
sweep(ice,samples(14,t=>bumper(.387+t*.423,y+.026*t,.076)),.015)
if([3,6,7,9].includes(id)){
skin(voidMat,samples(13,t=>[bumper(t*.442,nose-.03-.022*t,.043),bumper(t*.397,.237,.053)]))
for(let i=0;i<3;i++)sweep(alloy,samples(8,t=>bumper(t*.403,.394+.052*i,.062)),.008,8)
}
if(id===2)sweep(ice,[bumper(.602,y+.046,.109),bumper(.801,.17,.102)],.014)
}
skin(alloy,samples(30,t=>[diffuser(t*.916,.147),diffuser(t*.916,.375+.145*t**3)]))
skin(voidMat,samples(36,t=>[diffuser(t*.902,top-.206+.093*t*t),diffuser(t*.902,top+.026)]))
if(id===3||id===4||id===5)for(let x of [.514,.748])ring(red,...diffuser(x,top-.068,.071),.071,.018)
else if(id===7)for(let x of [.49,.62,.75])sweep(red,[diffuser(x,top-.142,.079),diffuser(x+.025,top,.079)],.026,4)
else if(mc){
sweep(red,[diffuser(0,top-.042,.065),diffuser(.56,top-.033,.065),diffuser(.846,top-.008,.065),diffuser(.868,top-.079,.071),diffuser(.777,.46,.08),diffuser(.595,.375,.081)],.017)}
else {
sweep(red,samples(20,t=>diffuser((id===0||id===9?0:.32)+t*(id===0||id===9?.858:.534),top-.056+.031*t,.073)),.019)
if(id===2)for(let u of [-1,1])sweep(red,[diffuser(.652,top-.031,.074),diffuser(.848,top-.039+u*.081,.074)],.014,6)}
lights.push(glow(o,s*.686,top-.045,R+.085,0xff1536,1.1,.39));glow(o,...(pors?lens(-2.02,3.18,.043):mc||id===5||id===8?lens(-2.059,3.72,.041):bumper(.68,nose-.038,.083)),0x72b9ff,.22,.137)
if(mc){
skin(tint,samples(24,t=>[diffuser(t*.43,.361+.365*t*t,.066),diffuser(t*.43,.745,.064)]))
sweep(alloy,samples(18,t=>diffuser(t*.43,.361+.365*t*t,.071)),.014)
for(let j=0;j<6;j++){let z=1.25+j*.085;let h=roofline(z)[0];bar(alloy,A(.02,h+.033,z),A(.462,h+.018,z),.032,.023)}
}
if(f40){
skin(voidMat,samples(30,t=>[diffuser(.916*t,.502,.059),diffuser(.916*t,.889,.059)]))
for(let i=0;i<14;i++)sweep(alloy,samples(14,t=>diffuser(.91*t,.503+.028*i,.062)),.004)
for(let u of [.54,.76]){
ell(red,...diffuser(u,.702,.082),.094,.094,.033)
ring(alloy,...diffuser(u,.702,.119),.093,.008)}
ell(voidMat,...diffuser(0,.288,.122),.063,.063,.018)
ring(chrome,...diffuser(0,.288,.135),.064,.01)
}
let ex=f40?.168:.138,ey=f40?.299:.691
if(rev){
let hex=samples(6,t=>diffuser(.139+.111*cos(t*2*pi),.691+.104*sin(t*2*pi),.154))
line(chrome,hex,.019)
skin(alloy,[[diffuser(.049,.135,.071),diffuser(.92,.148,.069)],[diffuser(.051,.479,.066),diffuser(.712,.456,.065)]])
}
ring(alloy,...diffuser(ex,ey,.119),.076,.015);ell(voidMat,...diffuser(ex,ey,.116),.076,.076,.013)
let f=glow(o,s*ex,ey,R+.29,0x38baff,1.2,1);f.visible=false;flames.push(f)
for(let u of [.18,.38,.58,.78])B(alloy,s*u,.19,R+.018,.019,.146,.202).rotation.x=-.28
part(aero,()=>{
if(f40){
skin(paint,samples(17,u=>{let z=1.545+.655*u
return [A(.918,.836,z),A(.936,.947+.264*sat(u*2.3),z),A(.886,.947+.264*sat(u*2.3),z),A(.865,.836,z)]}))
}
let post=id===4?.895:.562
bar(id===4?paint:alloy,A(post,tail-.086,1.8),A(post,wing,2.008),id===4?.083:.034,id===4?.228:.096)
skin(id===4?paint:alloy,samples(27,t=>{let x=t*1.009,h=wing+.045*t*t;return [A(x,h,1.901),A(x,h+.026,1.91),A(x,h+.048,2.149),A(x,h+.027,2.187),A(x,h,1.901)]}))
})
for(let z of [axle,1.4]){
let wheel=new T.Group();wheel.position.set(s*.921,.402,z);o.add(wheel);wheels.push(wheel)
function disc(m,r,x,len){mesh(wheel,new T.CylinderGeometry(r,r,len,40),m,s*x,0,0).rotation.z=pi/2}
disc(rubber,.404,0,.264);disc(rim,.324,.131,.016);disc(tire,.301,.14,.016);disc(flat(0x15131c),.242,.15,.008)
ell(flat(0xdf6707),1.071*s,.418,z+.181,.014,.122,.045)
for(let j=0;j<spokes;j++){
let a=2*pi*j/spokes
let spoke=box(wheel,rim,s*.167,.16*sin(a),.16*cos(a),.031,f40?.079:spokes>7?.019:.032,.307);spoke.rotation.x=-a+.13
if(spokes<=7&&!f40){let extra=box(wheel,rim,s*.168,.176*sin(a+.141),.176*cos(a+.141),.023,.014,.27);extra.rotation.x=-a-.253}
}
if(f40)disc(rim,.123,.167,.02);disc(carbon,.066,.167,.035);disc(alloy,.029,.195,.017)
}}
function batch(group){
let groups=new Map()
for(let obj of [...group.children])if(obj.isMesh){
let m=obj.material;if(!groups.has(m))groups.set(m,[])
obj.updateMatrix();let g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();g.deleteAttribute('uv');g.applyMatrix4(obj.matrix);groups.get(m).push(g);group.remove(obj)}
for(let [m,parts] of groups)mesh(group,mergeGeometries(parts),m)
}
batch(o);wheels.forEach(batch)
batch(aero);batch(graphics);graphics.visible=false
for(let [color,w,h,opacity,blend] of [[0,7.4,10,1,T.NormalBlending],[accent.color,4.9,5,.13,T.AdditiveBlending]]){
let shadow=mesh(o,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:halo,color,transparent:true,opacity,blending:blend,depthWrite:false}),0,.043,0);shadow.rotation.x=-pi/2}
return {id,o,rim,aero,graphics,paint,wheels,flames,lights,ci,top:top/3.6,power,grip,pitch}
}
function detailed(id){
let [make,name,ci,top,power,grip,pitch]=fleet[id]
const o=new T.Group(),aero=new T.Group(),graphics=new T.Group(),wheels=[],flames=[],lights=[]
o.visible=false;scene.add(o);o.add(aero)
let paint=lacquer(colors[ci]),rim=lacquer(0x666673,2)
let mats={cover:new T.MeshBasicMaterial({color:0x859abe,transparent:true,opacity:.16,depthWrite:false}),body:paint,glass:tint,metal:lacquer(0x737581,2),rim,tire:flat(0x0c0b12),trim:lacquer(0x111019,2),gold:flat(0xf98514),lens:lacquer(0x545870,2),stop:flat(0xdf0c2b),led:flat(0xd9f8ff),wing:lacquer(0x24222d,2)}
if(id===0){
const shape=[[.82,.715,-1.654],[.81,.761,-1.602],[.784,.796,-1.572],[.765,.811,-1.562],[.73,.826,-1.556],[.705,.83,-1.558],[.664,.825,-1.574],[.627,.811,-1.602],[.581,.769,-1.672],[.561,.71,-1.771],[.578,.645,-1.859],[.595,.625,-1.885],[.618,.61,-1.901],[.643,.598,-1.906],[.669,.592,-1.903],[.695,.591,-1.891],[.743,.602,-1.849],[.799,.644,-1.752]]
for(let side of [-1,1]){
let path=new T.CatmullRomCurve3(shape.map(([x,y,z])=>new V(side*(.69+(x-.69)*.91),.722+(y-.71)*.901,-1.746+(z+1.73)*.9)),true)
mesh(o,new T.TubeGeometry(path,56,.0055,6,true),flat(0xbed8ff))
for(let i of [-1,1])for(let j of [-1,1]){
let lamp=mesh(o,new T.SphereGeometry(.0135,12,8),ice,side*(.695+.051*i+.005*j),.755+.029*j,-1.749+.044*j+.021*i)
lamp.scale.x=1.4}
glow(o,side*.697,.761,-1.757,0x92cfff,.18,.13)
}}
let axles={F:new T.Group(),R:new T.Group()}
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
for(let [role,ax,count,n,v,i] of data[id]){
let packed=new Uint8Array(count*12),idx=new Uint32Array(n),pos=new Float32Array(count*3),normal=new Float32Array(count*3)
D.decodeVertexBuffer(packed,count,12,bytes(v));D.decodeIndexBuffer(new Uint8Array(idx.buffer),n,4,bytes(i))
let xyz=new Int16Array(packed.buffer),norm=new Int8Array(packed.buffer)
for(let j=0;j<count;j++)for(let k=0;k<3;k++){
pos[j*3+k]=xyz[j*6+k]*.0001;normal[j*3+k]=norm[j*12+6+k]/127}
let g=new T.BufferGeometry();g.setIndex(new T.BufferAttribute(idx,1));g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(normal,3))
let mat=mats[role];mat.side=T.DoubleSide
mesh(ax?axles[ax]:role==='wing'?aero:o,g,mat)
}
for(let axle of Object.values(axles)){
if(!axle.children.length)continue
let pivot=new T.Box3().setFromObject(axle).getCenter(new V())
for(let m of axle.children)m.position.sub(pivot)
axle.position.copy(pivot);wheels.push(axle);o.add(axle)}
let [height,z0,span]=({3:[1.07,1.84,.87],5:[1.11,1.77,.82],6:[.98,1.81,.91],7:[1.07,1.83,.86],8:[.994,1.86,.923],9:[.936,1.72,.946],10:[.915,1.875,.928]})[id]||[1.08,1.82,.9]
if(!aero.children.length){
for(let s of [-1,1]){
box(aero,alloy,s*.508,height+.049,z0,.043,.426,.093).rotation.x=.36
box(aero,alloy,s*span,height+.231,z0+.077,.029,.137,.325)}
box(aero,alloy,0,height+.227,z0+.083,span*2,.044,.257).rotation.x=-.095}
for(let s of [-1,1]){
let [x,y,z]=({0:[.686,.756,2.16],1:[.714,.57,2.141],3:[.731,.802,2.14],5:[.552,.793,2.16],6:[.713,.73,2.144],7:[.658,.77,2.16],8:[.723,.717,2.117],9:[.677,.657,2.18],10:[.696,.737,2.183],11:[.68,.72,2.14]})[id]
lights.push(glow(o,s*x,y,z,0xff142b,.51,.21))
let flame=glow(o,s*([0,1,11,9,10].includes(id)?.116:.65),id===1?.49:.274,2.39,0x38baff,1.2,1)
flame.visible=false;flames.push(flame)}
let shadow=mesh(o,new T.PlaneGeometry(6.7,9.4),new T.MeshBasicMaterial({map:halo,color:0,transparent:true,opacity:1,depthWrite:false}),0,.046,0);shadow.rotation.x=-pi/2
return {id,o,rim,aero,graphics,paint,wheels,flames,lights,ci,top:top/3.6,power,grip,pitch}
}

fleet.push(['Lamborghini','Aventador',8,358,20,1.035,1.3])
// Builds every car into the scene, hidden. Call once the mesh decoder is ready.
export function buildFleet(into){scene=into;return fleet.map((_,i)=>data[i]?detailed(i):car(i))}
