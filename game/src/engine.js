// The renderer, the scene, the camera, and the sky and lights every screen shares.
import {T,min,rand,tex} from './lib.js'
export const renderer=new T.WebGLRenderer({antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.08,1800)
document.body.prepend(renderer.domElement)
function resize(){renderer.setPixelRatio(min(devicePixelRatio,1.5,1800/innerWidth));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
onresize=resize;resize()
scene.fog=new T.FogExp2(0x945484,.0034)
const sky=tex(2048,1024,(c,w,h)=>{
let g=c.createLinearGradient(0,245,0,532)
for(let [k,v] of [[0,'#080f37'],[.5,'#392d80'],[.78,'#b04691'],[.93,'#ff776d'],[1,'#ffc680']])g.addColorStop(k,v)
c.fillStyle=g;c.fillRect(0,0,w,h)
for(let i=0;i<1800;i++){c.fillStyle='rgba(255,255,255,'+rand()*.6+')';c.fillRect(rand()*w,rand()*435,1,1)}
for(let i=0;i<240;i++){c.fillStyle='#ffa88b0a';c.fillRect(rand()*w,437+rand()*72,rand()*170,rand()*3)}
})
sky.mapping=T.EquirectangularReflectionMapping;scene.background=sky;scene.environment=sky
scene.add(new T.HemisphereLight(0xffeeff,0x8b84e4,1.7))
for(let [x,y,z,color] of [[5,8,3,0xffdbc7],[-6,3,-5,0x74dcff]]){let l=new T.DirectionalLight(color,2);l.position.set(x,y,z);scene.add(l)}
