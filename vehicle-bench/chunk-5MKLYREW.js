import{Ha as n,Ia as v,Q as s,b as c}from"./chunk-AZMVQZZW.js";var a=e=>"vec3("+e.map(t=>t.toFixed(4)).join(",")+")";function d(e,{time:t,level:m,shallow:l=[.05,.135,.125],deep:p=[.006,.03,.042],calm:o=0,depth:i=null}={}){let r=new s({side:c,uniforms:{...n(e),time:t,sea:{value:m}},vertexShader:`
      varying vec3 seaP;
      uniform float sea;
      void main(){
        seaP=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(seaP.x,sea,seaP.z,1.);
      }`,fragmentShader:`
      uniform float time,sea;
      varying vec3 seaP;
      ${v(e)}
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      // Height and slope of one size of wave.
      vec3 wave(vec2 p){
        vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
        float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+1.);
        return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));
      }
      void main(){
        vec3 p=vec3(seaP.x,sea,seaP.z),v=cameraPosition-p;float far=length(v);v/=far;
        float depth=${i===null?"sea-seaP.y":i.toFixed(1)};
        vec3 w1=wave(p.xz*vec2(.055,.11)+vec2(time*.13,time*.21)),w2=wave(p.xz*vec2(.21,.33)+w1.x*.6-vec2(time*.31,-time*.17));
        vec3 w3=wave(p.xz*vec2(.83,1.1)-vec2(time*.62,time*.5)+w2.x),w4=wave(p.xz*vec2(3.1,2.6)+vec2(time*1.1,-time*.9));
        float near=exp(-far*.004),fine=exp(-far*.022);
        vec2 slope=(w1.yz*vec2(.055,.11)*.9+w2.yz*vec2(.21,.33)*.30*near)*${(1-o).toFixed(2)}+(w3.yz*.075+w4.yz*.05*fine)*near*${(1-.55*o).toFixed(2)};
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        float grazing=pow(1.-max(dot(n,v),0.),5.),mirror=.02+.98*grazing/(1.+.6*(1.-near));
        vec3 r=reflect(-v,n);r.y=abs(r.y)+.17*(1.-.6*near);r=normalize(r);
        // Clear water over sand, then the drop into the dark.
        vec3 body=mix(${a(l)},${a(p)},smoothstep(1.,20.,depth));
        body*=.75+.5*w1.x+.35*w2.x*near;
        vec3 c=body*(skyLight(vec3(0.,1.,0.))*1.5+${a(e.light.map(h=>h*.16))}*max(SUN.y*6.,0.)/(1.+max(SUN.y*6.,0.))*2.+lampLight(p,vec3(0.,1.,0.)));
        c=mix(c,skyTone(r)*.92,mirror);
        // The sun's road on the water: slopes that would have to lean little to show it to you are common, and they glitter.
        ${e.sun[1]>0?`vec3 h=normalize(v+SUN);float tilt=(1.-h.y*h.y)/(h.y*h.y);
        float path=exp(-tilt/.021)*(.4+.6*pow(1.-max(dot(h,v),0.),5.));
        float spark=mix(1.,smoothstep(.56,.86,w3.x*.55+w4.x*.45)*3.6,.35+.6*fine);
        c+=${a(e.light)}*path*spark*.62;`:""}
        // Wash along the shore and round whatever stands in it.
        ${i===null?`float lap2=sin(1.25*depth+1.1*time+(w1.x+w2.x)*3.6);
        float foam=max(1.-smoothstep(.15,1.5,depth+w2.x*1.4-.7),(1.-smoothstep(-.35,.25,lap2))*(1.-smoothstep(0.,8.,depth))*smoothstep(.35,.75,w2.x*.6+w3.x*.5));
        c=mix(c,dayLight(vec3(.62,.66,.68),n,.35,1.),clamp(foam,0.,1.)*${(.8-.5*o).toFixed(2)});`:""}
        gl_FragColor=vec4(throughAir(c,cameraPosition,p),1.);
        #include <colorspace_fragment>
      }`});return r.userData={dry:!0},r}export{d as a};
