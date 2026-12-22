/** GLSL for the alley. World maths happens in "b space": x right, y down the alley, z up (as modelled). */
export const LIGHTS = 8;
const common = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp samplerCube;
uniform vec3 uG[6]; uniform vec3 uEye; uniform float uTime; uniform float uPower, uStall;
uniform vec4 uHP[${LIGHTS}]; uniform vec3 uHC[${LIGHTS}]; uniform int uHN; uniform vec3 uFog; uniform float uHaze;
uniform samplerCube cStall, cGym, cAlley; uniform float uEnv;
vec3 cube3(vec3 b){ return vec3(b.x,b.z,-b.y); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
/* light scattered by wet air between the eye and the surface: closed form per lamp */
vec3 air(vec3 b, vec3 c){
  vec3 d=b-uEye; float L=length(d); d/=L; vec3 s=vec3(0);
  for(int i=0;i<${LIGHTS};i++){ if(i>=uHN) break; vec3 q=uHP[i].xyz-uEye; float k=dot(q,d); float h=sqrt(max(dot(q,q)-k*k,0.)+uHP[i].w); s+=uHC[i]*((atan((L-k)/h)+atan(k/h))/h); }
  float T=exp(-max(0.,L-1.2)*.034*uHaze); float up=clamp(b.z*.045,0.,1.);
  return c*T+uFog*(1.-T)*(1.25-up)+s*uHaze*min(1.,L*.22);
}
vec3 boxed(vec3 p, vec3 r, vec3 lo, vec3 hi, vec3 c){ vec3 a=(hi-p)/r, b=(lo-p)/r; vec3 m=max(a,b); float t=min(min(m.x,m.y),m.z); return p+r*t-c; }
vec3 env(vec3 p, vec3 r, float rough){
  float lod=rough*5.6+.2; r+=vec3(1e-4);
  vec3 e;
  if(p.y>10.&&p.y<15.&&p.x<-1.7) e=textureLod(cGym,cube3(boxed(p,r,vec3(-5.2,10.2,0.),vec3(1.9,14.8,3.15),vec3(-1.9,12.3,1.5))),lod).rgb;
  else if(p.y>3.05&&p.y<6.75&&p.x>.75&&p.z<2.9) e=textureLod(cStall,cube3(boxed(p,r,vec3(-1.9,2.,0.),vec3(4.1,8.,2.95),vec3(1.1,4.8,1.55))),lod).rgb;
  else e=textureLod(cAlley,cube3(boxed(p,r,vec3(-1.85,-6.,-.1),vec3(1.85,26.,9.),vec3(0.,1.6,1.9))),lod).rgb;
  return e*uEnv;
}
/* fluorescent tubes as segment lights: crisp streaks on steel, glaze and broth */
float seg(vec3 p, vec3 N, vec3 V, vec3 a, vec3 b, float rough){
  vec3 R=reflect(-V,N), L0=a-p, ld=b-a; float t=clamp((dot(R,L0)*dot(R,ld)-dot(L0,ld))/max(dot(ld,ld)-pow(dot(R,ld),2.),1e-4),0.,1.);
  vec3 l=L0+ld*t; vec3 c=dot(l,R)*R-l; l+=c*clamp(.02/max(length(c),1e-4),0.,1.); float d=length(l); l/=d; vec3 H=normalize(l+V);
  float al=max(rough*rough,.004), al2=clamp(al+.02/(2.*d),0.,1.), nh=max(dot(N,H),0.), nl=max(dot(N,l),0.), nv=max(dot(N,V),.05);
  float D=al*al/(3.1416*pow(nh*nh*(al*al-1.)+1.,2.)); return min(D*(al/al2)*nl/(4.*max(nl,nv)*1.)/(d*d)*.9,14.);
}
vec3 tubes(vec3 p, vec3 N, vec3 V, float rough){
  vec3 s=vec3(0); float st=smoothstep(2.4,3.4,p.y)*smoothstep(7.4,6.6,p.y);
  if(st>0.) s+=uG[0]*st*(seg(p,N,V,vec3(1.18,4.87,2.5),vec3(1.18,6.37,2.5),rough)+seg(p,N,V,vec3(1.18,3.31,2.5),vec3(1.18,4.81,2.5),rough));
  if(p.y>10.&&p.y<15.&&p.x<-1.) s+=uG[3]*(seg(p,N,V,vec3(-3.8,11.3,3.),vec3(-2.3,11.3,3.),rough)+seg(p,N,V,vec3(-3.8,12.5,3.),vec3(-2.3,12.5,3.),rough)+seg(p,N,V,vec3(-3.8,13.7,3.),vec3(-2.3,13.7,3.),rough));
  return s;
}
`;
const vhead = /* glsl */ `
out vec3 vB; out vec3 vN; 
`;
export const worldVert = /* glsl */ `
in vec2 uv1; in vec4 _col; in vec4 _par; ${vhead}
out vec2 vUv; out vec2 vLm; out vec4 vCol; flat out vec4 vPar; out vec4 vRef; uniform mat4 uRefM; uniform float uReveal;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vB=vec3(w.x,-w.z,w.y); vec3 n=normalize(mat3(modelMatrix)*normal); vN=vec3(n.x,-n.z,n.y);
 vUv=uv; vLm=uv1; vCol=vec4(_col.rgb*_col.rgb,_col.a); vPar=_par; vRef=uRefM*w; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const worldFrag = /* glsl */ `
${common}
in vec3 vB; in vec3 vN; in vec2 vUv; in vec2 vLm; in vec4 vCol; flat in vec4 vPar; in vec4 vRef; out vec4 o;
uniform sampler2DArray tAlb, tNr, tMsk; uniform sampler2D tA, tB, tRef; uniform float uGround, uMirror, uRefOn, uWet, uRain; uniform vec2 uLayN;
vec3 cb(vec3 x){ return x*x*x; }
vec2 ripple(vec2 p, float t){ vec2 g=vec2(0); for(int k=0;k<2;k++){ vec2 q=p*(3.2+float(k)*1.7)+float(k)*7.3; vec2 c=floor(q); vec2 f=fract(q)-.5; float h=hash(c+float(k)*19.); float a=fract(t*(.9+h*.5)+h*11.); vec2 j=(vec2(hash(c+3.1),hash(c+8.7))-.5)*.5; vec2 d=f-j; float r=length(d); float w=sin((r-a*.42)*62.)*smoothstep(.075,.0,abs(r-a*.42))*(1.-a)*smoothstep(0.,.08,a); g+=d/max(r,.01)*w; } return g; }
void main(){
  float layer=floor(vPar.r*15.9375+.5); vec3 V=normalize(uEye-vB); vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 P=vec3(vUv,layer); vec3 alb=vec3(.8), nr=vec3(.5,.5,.55), mk=vec3(1.,0.,1.);
  if(layer<14.5){ alb=texture(tAlb,P).rgb; alb*=alb; mk=texture(tMsk,P).rgb; if(uMirror<.5) nr=texture(tNr,P).rgb; }
  vec3 A=cb(texture(tA,vLm).rgb), B=cb(texture(tB,vLm).rgb);
  vec3 E=A.r*uG[0]+A.g*uG[1]+A.b*uG[2]+B.r*uG[3]+B.g*uG[4]+B.b*uG[5];
  float tk=smoothstep(.0,.55,mk.r); alb=mix(alb,mix(vec3(.8),alb,.0)*0.+max(alb,vec3(.55)),(tk-mk.r)); alb*=mix(vec3(1.),vCol.rgb,tk); float metal=mk.g, rough=mix(nr.b,.24+(nr.b-.24)*.45,mk.g);
  /* paint worn through on edges */
  float worn=vCol.a*smoothstep(.42,.72,vn(vB.xy*31.+vB.z*37.)*.6+vn(vB.yz*9.+vB.x*13.)*.55)*step(.5,mk.r)*step(2.5,layer)*(layer<5.5||layer>9.5?1.:0.);
  alb=mix(alb,vec3(.42,.43,.41),worn*.85); metal=mix(metal,1.,worn); rough=mix(rough,.34,worn);
  if(uMirror>.5){ o=vec4(air(vB,alb*E*(1.-metal*.6)+alb*vPar.g*uPower*7.),1.); return; }
  vec3 dx=dFdx(vB), dy=dFdy(vB); vec2 ux=dFdx(vUv), uy=dFdy(vUv); float det=ux.x*uy.y-ux.y*uy.x; vec3 T=(dx*uy.y-dy*ux.y)*sign(det); vec3 Bt=(dy*ux.x-dx*uy.x)*sign(det);
  float tl=max(length(T),1e-9); T/=tl; Bt/=max(length(Bt),1e-9); vec2 nm=(nr.rg*2.-1.)*mix(1.,.28,metal); vec3 Nm=normalize(N+(T*nm.x+Bt*nm.y)*1.15);
  float occ=clamp(dot(E,vec3(.3333))*2.2+.05,0.,1.);
  vec3 col;
  if(uGround>.5){
    float pud=smoothstep(.40,.60,vn(vB.xy*1.05+3.)*.62+vn(vB.xy*3.3)*.3+(1.-mk.b)*.35-.02*abs(vB.x)); pud*=uWet; float damp=uWet;
    vec2 rp=ripple(vB.xy,uTime)*pud*uRain*smoothstep(14.,3.,length(vB-uEye));
    vec3 Ng=normalize(mix(Nm,N,pud*.94)+vec3(rp*.16,0.)); alb*=mix(1.,.26,damp); rough=mix(rough*.62,.035,pud);
    float F=.05+.95*pow(1.-max(dot(Ng,V),0.),3.6); float dist=length(uEye-vB);
    vec2 ruv=vRef.xy/vRef.w+(Ng.xy-N.xy*0.)*vec2(.09,.16)/(1.+dist*.06); vec3 rf=vec3(0);
    float lod=mix(3.6,.0,pud); float sp=mix(.055,.004,pud);
    if(uRefOn>.5){ for(int i=0;i<5;i++){ float k=float(i)-1.; rf+=textureLod(tRef,ruv+vec2(0.,k*sp),lod+abs(k)*.35).rgb; } rf/=5.; }
    else rf=env(vB,reflect(-V,Ng),rough)*1.;
    col=alb*E+rf*F*mix(.72,1.05,pud)*damp;
  } else {
    float outside=step(-1.86,vB.x)*step(vB.x,1.86)*step(vB.z,40.); float w=uWet*outside*smoothstep(.25,.9,N.z)*(vB.y>3.1&&vB.y<6.7&&vB.x>.8?0.:1.);
    rough=mix(rough,.09,w*.8); alb*=1.-w*.35; float runs=uWet*outside*(1.-abs(N.z))*smoothstep(.5,.75,vn(vec2((vB.x+vB.y)*7.,vB.z*.7)))*.6; rough=mix(rough,.2,runs*.7); alb*=1.-runs*.25;
    rough=mix(rough,max(rough,.95),step(.35,metal)*step(2.2,vB.x)); /* cookware on the back shelf is brushed: sharp reflections of the stools read as a face */
    float nv=max(dot(Nm,V),0.); vec3 f0=mix(vec3(.04),alb,metal); vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
    vec3 R=reflect(-V,Nm); col=alb*(1.-metal)*E+env(vB,R,rough)*F*occ+tubes(vB,Nm,V,rough)*F*min(1.,occ*1.4);
  }
  col+=alb*vPar.g*uPower*7.;
  o=vec4(air(vB,col),1.);
}`;
export const signFrag = /* glsl */ `
${common}
in vec3 vB; in vec3 vN; in vec2 vUv; in vec2 vLm; in vec4 vCol; flat in vec4 vPar; in vec4 vRef; out vec4 o;
uniform sampler2D tMap, tA, tB; uniform float uLive, uMirror, uFlick;
vec3 cb(vec3 x){ return x*x*x; }
void main(){ vec4 t=texture(tMap,vUv); if(t.a<.02) discard; vec3 c=pow(t.rgb,vec3(2.2)); float em=vPar.g*4.; vec3 V=normalize(uEye-vB);
  vec3 A=cb(texture(tA,vLm).rgb), B=cb(texture(tB,vLm).rgb); vec3 E=uLive>.5?vec3(.04):A.r*uG[0]+A.g*uG[1]+A.b*uG[2]+B.r*uG[3]+B.g*uG[4]+B.b*uG[5];
  float far=step(30.,vB.y); float lum=dot(c,vec3(.3,.6,.1)); float redness=clamp((c.r-max(c.g,c.b))*2.,0.,1.);
  float hot=mix(1.5,3.4,smoothstep(.75,.1,lum)); float fl=mix(1.,uFlick,redness*step(vB.y,3.)*step(3.,vB.z));
  vec3 col=c*E+c*em*hot*uPower*fl*mix(1.,1.7,uLive)*mix(1.,.8,far);
  if(em>.1&&far<.5&&uMirror<.5){ vec3 R=reflect(-V,normalize(vN)); col+=env(vB,R,.12)*(.04+.6*pow(1.-max(dot(normalize(vN),V),0.),5.)); }
  o=vec4(air(vB,col),t.a); }`;
export const glassFrag = /* glsl */ `
${common}
in vec3 vB; in vec3 vN; in vec2 vUv; in vec2 vLm; in vec4 vCol; flat in vec4 vPar; in vec4 vRef; out vec4 o; uniform float uWater;
void main(){ vec3 V=normalize(uEye-vB), N=normalize(vN); if(!gl_FrontFacing) N=-N; float f=pow(1.-max(dot(N,V),0.),3.); vec3 e=env(vB,reflect(-V,N),.04)*(.05+.9*f)+tubes(vB,N,V,.1)*.05;
  if(uWater>.5){ vec3 th=env(vB,refract(-V,N,.75),.1); vec3 c=mix(th*vec3(.35,.95,.8)*.8,vec3(.16,.62,.5)*uStall*.42,.55)+e; if(N.z>.8) c+=vec3(.5,1.,.85)*uStall*.35; o=vec4(air(vB,c),.86); }
  else o=vec4(air(vB,e+vec3(.5,.8,.72)*.05*uStall),clamp(.10+f*.75+dot(e,vec3(.25)),0.,1.)); }`;
export const shadowFrag = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; void main(){ float r=length(vUv-.5)*2.; float a=smoothstep(1.,.45,r)*.42+smoothstep(.72,.5,r)*.38; o=vec4(0.,.006,.004,a); }`;
export const simpleVert = /* glsl */ `out vec2 vUv; out vec3 vB; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vB=vec3(w.x,-w.z,w.y); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const skyFrag = /* glsl */ `${common} in vec2 vUv; in vec3 vB; out vec4 o; void main(){ o=vec4(air(vB,vec3(0.)),1.); }`;
export const rainVert = /* glsl */ `
precision highp float; in vec4 aSeed; uniform float uTime, uLen; uniform vec3 uEye; uniform vec4 uHP[${LIGHTS}]; uniform vec3 uHC[${LIGHTS}]; uniform int uHN; out vec3 vC; out vec2 vUv;
void main(){ vec3 box=vec3(4.6,11.,6.5); vec3 p=aSeed.xyz*box; p.z-=uTime*(7.5+aSeed.w*3.); p.x+=uTime*.25; vec3 org=vec3(uEye.x,uEye.y+4.6,uEye.z+1.); p=mod(p-org+box*.5,box)+org-box*.5;
  float roof=(p.x>.72&&p.y>3.&&p.y<6.75&&p.z<2.75)||abs(p.x)>1.75||(p.x<-.95&&p.y>2.4&&p.y<5.5&&p.z<2.6)?0.:1.; if(p.z<.0) roof=0.;
  vec3 c=vec3(.02,.03,.028); for(int i=0;i<${LIGHTS};i++){ if(i>=uHN) break; vec3 d=uHP[i].xyz-p; c+=uHC[i]*9./(dot(d,d)+.5); }
  vec3 view=normalize(p-uEye); vec3 dn=normalize(vec3(.03,0.,-1.)); vec3 sd=normalize(cross(view,dn)); float dist=length(p-uEye); vec3 q=p+dn*(position.y*uLen*(.6+aSeed.w))+sd*position.x*(.0011+dist*.00055);
  vC=c*roof*smoothstep(.25,1.2,dist)*smoothstep(10.,5.,dist); vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(q.x,q.z,-q.y,1.); }`;
export const rainFrag = /* glsl */ `precision highp float; in vec3 vC; in vec2 vUv; out vec4 o; void main(){ float a=(1.-abs(vUv.x*2.-1.))*smoothstep(0.,.3,vUv.y)*smoothstep(1.,.7,vUv.y); o=vec4(vC*a*.5,0.); }`;
export const steamVert = /* glsl */ `
precision highp float; in vec4 aP; in vec4 aQ; uniform float uTime; uniform vec3 uEye; out vec2 vUv; out float vA; out float vS;
void main(){ float t=fract(uTime*aQ.x+aQ.y); vec3 p=aP.xyz; p.z+=t*aQ.z; p.x+=sin(t*5.+aQ.y*20.)*.03*aQ.z-.10*t*t*aQ.z; float s=aP.w*(.45+t*1.5); vec3 f=normalize(p-uEye); vec3 r=normalize(cross(f,vec3(0,0,1))); vec3 u=cross(r,f);
  p+=(r*position.x+u*position.y*1.35)*s; vUv=uv; vA=smoothstep(0.,.18,t)*pow(1.-t,1.6)*aQ.w; vS=aQ.y*31.+t*1.2; gl_Position=projectionMatrix*viewMatrix*vec4(p.x,p.z,-p.y,1.); }`;
export const steamFrag = /* glsl */ `precision highp float; in vec2 vUv; in float vA; in float vS; out vec4 o; uniform float uStall;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);} float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=vUv-.5; float r=length(p)*2.; vec2 w=vec2(n2(vUv*3.+vS),n2(vUv*3.-vS+9.)); float d=n2(vUv*vec2(3.2,2.2)+w*1.7+vec2(0.,-vS))*.65+n2(vUv*7.+w*2.+vS)*.35; float a=smoothstep(1.,.15,r)*smoothstep(.32,.85,d)*vA; o=vec4(vec3(.62,.62,.57)*uStall*a,a*.35); }`;
/* ---------- post ---------- */
export const fsVert = /* glsl */ `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const downFrag = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 S(vec2 d){ return min(texture(t,vUv+d*px).rgb,vec3(24.)); }
float K(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))*first); }
void main(){ vec3 a=S(vec2(-1,-1)),b=S(vec2(1,-1)),c=S(vec2(-1,1)),d=S(vec2(1,1)),e=S(vec2(0)); float ka=K(a),kb=K(b),kc=K(c),kd=K(d),ke=K(e)*2.; o=vec4((a*ka+b*kb+c*kc+d*kd+e*ke)/(ka+kb+kc+kd+ke),1.); }`;
export const upFrag = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t, base; uniform vec2 px; uniform float k; void main(){ vec3 s=vec3(0); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ float w=(i==0?2.:1.)*(j==0?2.:1.); s+=texture(t,vUv+vec2(float(i),float(j))*px).rgb*w; } o=vec4(mix(texture(base,vUv).rgb,s/16.,k),1.); }`;
export const finalFrag = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t, bloom, half1, half2, tD; uniform vec2 res; uniform float uTime, uBloom, uDof, uFocus, uRange2, uNear, uFar, uExp, uGrain, uVig, uFade; uniform vec3 uFadeC;
float lin(float d){ float z=d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 neutral(vec3 c){ float s=.8-.04, d=.15; float x=min(c.r,min(c.g,c.b)); float off=x<.08?x-6.25*x*x:.04; c-=off; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float D=1.-s; float np=1.-D*D/(p+D-s); c*=np/p; float g=1.-1./(d*(p-np)+1.); return mix(c,vec3(np),g); }
void main(){ vec3 c=texture(t,vUv).rgb; 
  if(uDof>0.){ float d=lin(texture(tD,vUv).r); float co=clamp((abs(d-uFocus)/d-uRange2)*uDof,0.,1.); vec2 a=vec2(1.)/res; float m=co;
    vec3 s=vec3(0); float W=0.; float R=co*10.; float big=smoothstep(.25,.7,co); if(co>.02){ for(int i=0;i<14;i++){ float fi=float(i)+.5; float r=sqrt(fi/14.)*R; float th=fi*2.39996+h(gl_FragCoord.xy)*.0; vec2 u=vUv+vec2(cos(th),sin(th))*r*a*1.6; float dd=lin(texture(tD,u).r); float cc=clamp((abs(dd-uFocus)/dd-uRange2)*uDof,0.,1.); float w=dd<d-.25?cc+.02:1.; vec3 q=mix(texture(half1,u).rgb,texture(half2,u).rgb,big); w*=1.+min(dot(q,vec3(.4)),4.); s+=q*w; W+=w; } s/=W; c=mix(c,s,smoothstep(.02,.22,m)); } }
  c=mix(c,texture(bloom,vUv).rgb,uBloom); c*=uExp;
  float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,1.08); c=c*vec3(1.02,1.,.985)+vec3(.0,.0032,.0026);
  c=neutral(c); c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.32);
  vec2 q=vUv-.5; c*=1.-uVig*smoothstep(.25,.95,dot(q,q)*2.2); c+=(h(gl_FragCoord.xy+fract(uTime)*61.)-.5)*uGrain; c=mix(c,uFadeC,uFade); o=vec4(c,1.); }`;
