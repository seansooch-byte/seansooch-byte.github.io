import{A as u,C as x,H as g,O as w,Q as h,R as b,X as y,i as v,l as f,m,na as T}from"./chunk-AZMVQZZW.js";var k=()=>{let t=new y(new Uint8Array([128,128,128,255]),1,1);return t.needsUpdate=!0,t},c={rock:{value:k()},cover:{value:k()}},p=null,P={crowns:`float hill(vec2 p){float best=0.;vec2 c=p*13.,i=floor(c);for(int v=-1;v<=1;v++)for(int u=-1;u<=1;u++){vec2 k=mod(i+vec2(u,v),13.);
    vec2 o=i+vec2(u,v)+.5+.8*(vec2(rnd(k),rnd(k+31.))-.5)-c;float r=.55+.45*rnd(k+7.);best=max(best,sqrt(max(0.,1.-dot(o,o)/(r*r)))*(.5+.5*rnd(k+3.)));}
    return best*(.80+.40*per(p*64.,64.))*.9;}`,turf:"float hill(vec2 p){float a=per(vec2(p.x*96.+3.*per(p*8.,8.),p.y*24.),24.)*.5+per(p*32.,32.)*.3+per(p*128.,128.)*.35;return a*.62;}",snow:"float hill(vec2 p){float w=per(p*vec2(4.,8.)+.6*per(p*4.,4.),4.);return .62*w+.11*per(vec2(p.x*12.,p.y*24.)+.8*per(p*6.,6.),12.)+.05*per(p*128.,128.);}",sand:"float hill(vec2 p){float w=sin(6.2831853*(p.y*22.+1.4*per(p*5.,5.)));float s=smoothstep(.70,.82,per(p*56.,56.));return .30+.10*w*per(p*6.+2.,6.)+.25*per(p*16.,16.)+.4*s;}",litter:`float stick(vec2 p,float n){float a=per(p*n,n);return pow(1.-abs(2.*a-1.),9.);}
    float hill(vec2 p){vec2 q=p+.05*vec2(per(p*5.,5.),per(p*5.+2.5,5.));
    return .34*per(q*4.,4.)+.20*per(q*11.+.5*per(p*7.,7.),11.)+.13*stick(q,13.)*per(p*6.+1.,6.)+.10*stick(q.yx+.37,19.)+.16*per(p*61.,61.)+.14*per(p*128.,128.);}`},F=`
  float rnd(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float per(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(mod(i,n)),rnd(mod(i+vec2(1,0),n)),f.x),mix(rnd(mod(i+vec2(0,1),n)),rnd(mod(i+1.,n)),f.x),f.y);}
`;function D(t){if(!p)return;let a=new w(new T(2,2)),s=new b;a.frustumCulled=!1;let o=(e,r={})=>{let l=new x(512,512,{depthBuffer:!1,generateMipmaps:!0,minFilter:m,anisotropy:4,wrapS:v,wrapT:v});a.material=new h({depthTest:!1,depthWrite:!1,uniforms:r,vertexShader:"varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}",fragmentShader:"varying vec2 at;"+e});let d=t.getRenderTarget();return t.setRenderTarget(l),t.render(a,s),t.setRenderTarget(d),a.material.dispose(),l.texture},n=(e,r)=>`${F}${e}
    void main(){float e=1./512.,h=hill(at),x=hill(at-vec2(e,0.))-hill(at+vec2(e,0.)),y=hill(at-vec2(0.,e))-hill(at+vec2(0.,e));
      vec2 s=vec2(x,y)*${r.toFixed(1)};s/=sqrt(1.+dot(s,s));gl_FragColor=vec4(.5+.5*s,clamp(h,0.,1.),1.);}`;if(c.cover.value=o(n(P[p],{crowns:15,turf:7,snow:11,sand:9,litter:6}[p])),c.rock.value=o(n("float hill(vec2 p){float s=0.,k=.5,n=6.;for(int i=0;i<6;i++){s+=k*(1.-abs(2.*per(p*vec2(n,n)+s*.8,n)-1.));k*=.5;n*=2.;}return .25+.5*s;}",7)),typeof createImageBitmap=="function")return import("./rock-6JCEJIJ6.js").then(({default:e})=>fetch(e)).then(e=>{if(!e.ok)throw e.status;return e.blob()}).then(e=>createImageBitmap(e,{imageOrientation:"flipY",colorSpaceConversion:"none"})).then(e=>{let r=new u(e);r.flipY=!1,r.generateMipmaps=!1,r.minFilter=f,r.needsUpdate=!0;let l=c.rock.value;c.rock.value=o(`uniform sampler2D map;float get(float n){vec2 p=clamp(at,vec2(.001),vec2(.999));return texture2D(map,vec2((p.x+n)/3.,p.y)).r;}
        void main(){gl_FragColor=vec4(get(0.),get(1.),clamp((get(2.)-.40)*2.1+.5,0.,1.),1.);}`,{map:{value:r}}),l.dispose(),r.dispose()}).catch(()=>{})}var C=t=>{let a=new g(t);return`vec3(${a.r.toFixed(4)},${a.g.toFixed(4)},${a.b.toFixed(4)})`};function S(t,{cover:a="crowns",where:s="0.",size:o=60,rough:n=1,stone:e=26,bare:r}={}){p=a,Object.assign(t.userData,{smooth:!0,bump:!0});let l=t.onBeforeCompile,d=t.customProgramCacheKey();t.customProgramCacheKey=()=>d+"-ground"+s+o+n+e+r,t.onBeforeCompile=function(i,z){l.call(this,i,z),Object.assign(i.uniforms,{rockTile:c.rock,coverTile:c.cover}),i.vertexShader=`varying vec3 landP,landN;
`+i.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
 landP=position;landN=normal;`),i.fragmentShader=`uniform sampler2D rockTile,coverTile;varying vec3 landP,landN;vec3 landBump=vec3(0.);float landOpen=1.;
      // One tile laid on the land from two sides, the two it faces most: the lean of the stone as it stands in the world, and its tone.
      // Where a slope leans the same way on all three, each must keep some weight, or the stone there is black.
      vec4 clad(sampler2D tile,vec3 p,vec3 a){
        vec3 w=a;float least=min(w.x,min(w.y,w.z));w=max(w-least*.9,0.);w=w*w*w;w/=max(w.x+w.y+w.z,1e-5);
        vec3 dx=dFdx(p),dy=dFdy(p);vec4 s=vec4(0.);
        if(w.x>.01){vec3 t=textureGrad(tile,p.zy,dx.zy,dy.zy).rgb;s+=w.x*vec4(0.,t.g-.5,t.r-.5,t.b);}
        if(w.y>.01){vec3 t=textureGrad(tile,p.xz,dx.xz,dy.xz).rgb;s+=w.y*vec4(t.r-.5,0.,t.g-.5,t.b);}
        if(w.z>.01){vec3 t=textureGrad(tile,p.xy,dx.xy,dy.xy).rgb;s+=w.z*vec4(t.r-.5,t.g-.5,0.,t.b);}
        return s;
      }
`+i.fragmentShader.replace("#include <alphamap_fragment>",`
      {
      vec3 n=normalize(landN),tint=diffuseColor.rgb;float far=distance(cameraPosition,landP);
      float mottle=${/mottle/.test(s)?"texture2D(rockTile,landP.xz*.0061).b*.40+texture2D(rockTile,landP.zx*.031).b*.34+texture2D(rockTile,landP.xz*.17+landP.y*.05).b*.26":"0."};
      float cover=clamp(${s},0.,1.);
      vec3 a=abs(n);
      vec4 big=vec4(0.,0.,0.,.5),small=vec4(0.,0.,0.,.5);
      if(cover<.98){big=clad(rockTile,landP/${e.toFixed(1)},a);if(far<260.)small=mix(clad(rockTile,landP/${(e/5.3).toFixed(2)}+.37,a),small,smoothstep(130.,260.,far));}
      vec3 t=vec3(.5),t2=vec3(.5,.5,.5);
      if(cover>.02){vec4 k=clad(coverTile,landP/${o.toFixed(1)},a);t=vec3(k.w);landBump=k.xyz*2.2*cover*(1.-.6*smoothstep(500.,1500.,far));${a==="snow"?"float even=smoothstep(280.,1000.,far);t=mix(t,vec3(.5),even*.9);landBump*=1.-.85*even;":""}if(far<300.){t2=texture2D(coverTile,landP.xz/${(o/3.7).toFixed(2)}+.3).rgb;landBump+=vec3(t2.r-.5,0.,t2.g-.5)*1.1*cover*(1.-smoothstep(120.,300.,far));}}
      landBump+=(big.xyz*2.0+small.xyz*1.7)*(1.-cover)*${n.toFixed(2)};
      float worn=mix(1.,(.30+1.4*big.w)*(.55+.9*small.w),${Math.min(1,n).toFixed(2)}),grown=(.52+.96*t.x)*(.74+.52*t2.b);
      landOpen=mix(clamp(.35+.9*big.w+.35*(small.w-.5),.25,1.1),clamp(.38+1.1*t.x,.3,1.1),cover);
      ${r===void 0?"":`tint=diffuseColor.rgb=mix(${C(r)},diffuseColor.rgb,cover);`}
      diffuseColor.rgb*=mix(worn,grown,cover);${a==="litter"?`
      // Fallen needles are rust, moss is green where it stays wet, and the earth shows dark between them. Little sky comes down through old trees.
      landOpen*=.62;
      float bed=texture2D(coverTile,landP.xz*.0113).b*.6+texture2D(coverTile,landP.zx*.043+.2).b*.4,bits=texture2D(coverTile,landP.zx*.31).b,lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));
      vec3 forest=mix(vec3(1.55,.86,.48),vec3(.62,1.12,.42),smoothstep(.40,.58,bed));forest=mix(forest,vec3(.50,.42,.36),.8*smoothstep(.55,.30,bed)*smoothstep(.35,.6,bits));
      diffuseColor.rgb=mix(diffuseColor.rgb,forest*lum*(.70+.7*bits),.78*cover*(1.-.4*smoothstep(80.,400.,far)));`:""}
      }`)}}export{D as a,S as b};
