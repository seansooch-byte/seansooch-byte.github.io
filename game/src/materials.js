// Materials shared by the map, the garage studio and the vehicles.
import {T,flat,lit} from './lib.js'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
export {Reflector}
export const white=flat(0xbec9df),dark=flat(0x11132a),rail=flat(0x353450),neon=flat(0x55eeff),hot=flat(0xff427b),lime=flat(0xe1ff44),warm=flat(0xffdc9b),leaf=flat(0x101530)
// The wet-asphalt mirror: the reflection is broken up by a per-cell noise so it reads as a road, not glass.
export const shader={...Reflector.ReflectorShader}
shader.vertexShader='varying vec2 road;\n'+shader.vertexShader.replace('vUv =','road=position.xy; vUv =')
shader.fragmentShader='varying vec2 road;\n'+shader.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
float n=fract(sin(dot(floor(road*vec2(25.,70.)),vec2(13.27,71.63)))*4591.);
vec4 uv=vUv;
uv.y+=uv.w*(n-.5)*.014;
vec4 base=texture2DProj(tDiffuse,uv);
`).replace('blendOverlay( base.rgb, color )','vec3(.005,.006,.014)*(.7+n*.6)+base.rgb*(.22+.11*n)')
export const tire=flat(0x090913),glass=lit(0x11172b),steel=lit(0x9499a9),red=flat(0xff153b),ice=flat(0xe2ffff)
export const colors=['#ff5609','#f5f2ed','#adff09','#00b9ff','#8336ff','#ff1672','#303343','#ee101b','#ffbe08','#1244c9']
export const carbon=lit(0x171721),chrome=lit(0xbabac6),gold=lit(0xdfa356),rotor=lit(0x535362)
export function lacquer(col,type=0){
const color=new T.Color(col)
const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{pigment:{value:color},finish:{value:0},decal:{value:0},ink:{value:new T.Color(0x08080e)},plate:{value:null},kind:{value:type}},vertexShader:`
varying vec3 P,N,localPos,localN;
void main(){
localPos=position;localN=normal;P=(modelMatrix*vec4(position,1.)).xyz;
N=mat3(modelMatrix)*normal;
gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`,fragmentShader:`
uniform vec3 pigment,ink;uniform float kind,finish,decal;uniform sampler2D plate;
varying vec3 P,N,localPos,localN;
float bell(float x){return exp(-x*x);}
void main(){
vec3 v=normalize(cameraPosition-P),n=normalize(N);
if(dot(n,v)<0.) n=-n;
vec3 r=reflect(-v,n);
float f=pow(1.-max(dot(n,v),0.),3.);
float a=atan(r.x,r.z);
float h=r.y;
float hemi=smoothstep(-.52,.91,n.y);
float key=pow(max(dot(n,normalize(vec3(-.9,.48,.24))),0.),4.);
float sun=pow(max(dot(n,normalize(vec3(.45,.35,-.86))),0.),6.);
vec3 light=vec3(.027,.017,.033)+vec3(.185,.136,.24)*hemi+vec3(.98,.42,.39)*key+vec3(.48,.37,.57)*sun;
vec3 env=mix(vec3(.019,.012,.03),vec3(.075,.085,.25),smoothstep(-.28,.42,h));
env+=vec3(.73,.145,.27)*bell((h-.115)*6.)*(.54+.44*sin(3.*a));
env+=vec3(.44,.47,.92)*bell((h-.42)*9.)*(.4+.36*cos(5.*a));
env+=vec3(1.,.39,.25)*bell((h-.18)*68.)*(.38+.36*cos(a*4.));
env+=vec3(3.4,2.2,1.95)*bell((h-.36-.11*sin(2.*a))*41.)*pow(max(0.,cos(3.*a+.57)),4.);
env+=vec3(1.7,2.3,4.1)*bell((h-.64)*65.)*max(0.,sin(5.*a));
env+=vec3(5.,3.,1.75)*pow(max(dot(r,normalize(vec3(-.8,.28,.36))),0.),145.);
env+=vec3(.15,.16,.38)*bell((h+.15)*19.);
// Finish: gloss as mixed, matte with the reflections all but gone, pearl shifting hue toward the edges.
vec3 base=finish==2.?mix(pigment,pigment.gbr*.75+.18,.65*pow(1.-max(dot(n,v),0.),1.4)):pigment;
vec3 rgb=base*light*vec3(1.16,1.04,1.)+env*(.049+.44*f+base*.35)*(finish==1.?.12:1.);
if(kind==1.)rgb=vec3(.001,.002,.006)+env*(.018+.10*f)+vec3(.009,.009,.036)*hemi;
if(kind==2.)rgb=pigment*light+env*(.046+.15*f);
// Decals are drawn in the vehicle's own space: x across, y up, z along, nose at -z. A flank's artwork is flipped on
// the left side so a number reads left to right from either side.
if(kind==0.&&decal>0.){
vec3 q=localPos,m=normalize(localN),coat=ink*light+env*.05;
bool top=q.y>.39&&abs(m.y)>.22,flank=abs(m.x)>.5&&abs(m.y)<.75&&q.y>.2;
if(decal==1.&&top&&abs(q.x)<.206&&abs(q.x)>.024)rgb=coat;
if(decal==2.&&top&&(q.x>.16&&q.x<.4||q.x>.46&&q.x<.5))rgb=coat;
if(decal==3.&&flank){float band=q.y-.47-.05*q.z;if(q.z>-1.75&&q.z<2.&&(abs(band)<.055||abs(band+.1)<.014))rgb=coat;}
if(decal==4.&&flank){vec2 c=vec2((q.z-.12)*(q.x<0.?1.:-1.),q.y-.6)/.46;float r=length(c);
if(r<.5){vec3 figure=dot(ink,vec3(.2126,.7152,.0722))>.3?vec3(.012,.012,.02):vec3(.9,.9,.93)*light;rgb=mix(coat,figure,max(texture2D(plate,c+.5).r,step(.44,r)));}}
}
rgb*=smoothstep(-.09,.46,P.y)*.79+.21;
gl_FragColor=vec4(rgb,1.);
#include <colorspace_fragment>
}`})
m.color=color;return m
}
export const tint=lacquer(0x070c15,1),alloy=lacquer(0x31303a,2),rubber=flat(0x0a0911),voidMat=flat(0x04050a)
