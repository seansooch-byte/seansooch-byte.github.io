// Shared helpers: DOM lookup, math, the seeded random sequence and the small mesh and texture builders.
// The random sequence is shared by every module, so the order in which main.js builds things keeps the world identical.
import * as T from 'three'
export {T}
export const $=id=>document.getElementById(id),V=T.Vector3,pi=Math.PI,{sin,cos,abs,min,max}=Math,clamp=T.MathUtils.clamp
let seed=418
export const rand=()=> (seed=seed*16807%2147483647)/2147483647
export const flat=color=>new T.MeshBasicMaterial({color}),lit=color=>new T.MeshStandardMaterial({color,roughness:.28,metalness:.3})
export function mesh(parent,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
export const cube=new T.BoxGeometry(),box=(p,m,x,y,z,w,h,d)=>{let o=mesh(p,cube,m,x,y,z);o.scale.set(w,h,d);return o}
export function tex(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
// A soft round glow, used for lights, flames and shadows. (No page, no glow: lets the simulation run under Node.)
export const halo=typeof document==='undefined'?null:tex(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.28,'#ffffff65');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128)})
export function glow(p,x,y,z,color,w,h){let o=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));o.position.set(x,y,z);o.scale.set(w,h,1);p.add(o);return o}
