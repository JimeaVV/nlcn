// Each layer of the bowl is a picture rendered from 32 degrees above, with a
// grey sheet of four maps: inner structure, height, gloss, and a mask.
import * as THREE from 'three'

export const PITCH = (32 * Math.PI) / 180
const cos = Math.cos(PITCH).toFixed(6)
const sin = Math.sin(PITCH).toFixed(6)
const crop = { left: -1.32, right: 1.32, bottom: -1.12, top: 1.08 }

export type Picture = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>

const plain = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`

/**
 * The whole bowl as a relief: the height map gives every point of the picture
 * its place in space, so it can stand on the counter and be seen by the
 * walking camera. uFlat moves it onto its flat picture, where the layers are.
 */
const relief = /* glsl */ `
varying vec2 vUv; varying float vDepth;
uniform sampler2D uMap,uDat; uniform mat4 uWalk; uniform vec3 uAt,uRight,uAhead; uniform float uUnit,uFlat;
void main(){
  vUv=uv;
  // Outside the bowl the map holds nothing true: take the height of the rim
  // nearest to the middle, or the edge grows spikes.
  vec2 at=uv, inward=(vec2(.5,.5)-uv)*.03; bool outside=textureLod(uMap,uv,0.).a<.9;
  if(outside) for(int i=0;i<24;i++){ at+=inward; if(textureLod(uMap,at,0.).a>.9){ at+=inward*.5; break; } }
  float z=textureLod(uDat,(clamp(at,.003,.997)+1.)*.5,0.).r*1.7-.85;
  float y=(position.y-z*${cos})/${sin};
  vec4 w=uWalk*vec4(uAt+uUnit*(position.x*uRight+y*uAhead+vec3(0.,z,0.)),1.);
  vec4 o=projectionMatrix*modelViewMatrix*vec4(position,1.);
  vDepth=w.z/w.w*.5+.5;
  gl_Position=vec4(mix(w.xy/w.w,o.xy/o.w,uFlat),0.,1.);
}`

const surface = (standing: boolean) => /* glsl */ `
precision highp float; varying vec2 vUv;
uniform sampler2D uMap,uDat; uniform vec4 uCrop; uniform vec2 uPar,uSpot; uniform float uOp,uLo,uHi,uRip,uTime,uFront,uCut; uniform vec3 uTone;
${standing ? 'varying float vDepth; uniform sampler2D uDepth; uniform vec2 uRes; uniform float uHide; float far(float d){ float z=d*2.-1.; return 2.*.03*160./(160.03-z*159.97); }' : ''}
const float C=${cos},S=${sin};
vec2 q(vec2 uv,vec2 o){ return (clamp(uv,.003,.997)+o)*.5; }
float hgt(vec2 uv){ return textureLod(uDat,q(uv,vec2(1.,1.)),0.).r*1.7-.85; }
void main(){
  vec2 uv=vUv, wh=uCrop.yw-uCrop.xz, sp=uCrop.xz+uv*wh;
  for(int i=0;i<2;i++){ float z=hgt(uv); float y=((uCrop.z+uv.y*wh.y)-z*C)/S; vec2 sh=vec2(uPar.x*y,-uPar.y*(z*S-y*C)); uv=vUv+sh/wh; }
  float z=hgt(uv);
  if(uRip>.001){ vec2 c=vec2(sp.x,sp.y/S); float r=length(c); uv+=vec2(c.x,c.y*S)/max(r,.05)*sin(r*26.-uTime*11.)*.006*uRip*smoothstep(1.,.2,r); }
  vec4 col=texture2D(uMap,uv); col.rgb*=col.a;
  float gl=texture2D(uDat,q(uv,vec2(0.))).r, xr=texture2D(uDat,q(uv,vec2(0.,1.))).r;
  float spot=exp(-dot(sp-uSpot,sp-uSpot)*2.6);
  col.rgb*=uTone; vec3 lit=col.rgb+(col.rgb*1.1+vec3(.10,.13,.12)*col.a)*gl*gl*spot*.62;
  float inside=smoothstep(uLo-.012,uLo+.012,z)*(1.-smoothstep(uHi-.012,uHi+.012,z));
  float d=pow(xr,.85); vec3 st=mix(vec3(.02,.20,.145),vec3(.36,.93,.70),smoothstep(.0,.55,d)); st=mix(st,vec3(.93,1.,.97),smoothstep(.55,1.,d));
  vec4 xx=vec4(st*(d*.95+.03),clamp(.42+d,0.,1.))*smoothstep(.02,.5,col.a+xr*2.);
  if(uCut>.5) xx=vec4(0.);
  float edge=(exp(-pow((z-uLo)/.011,2.))+exp(-pow((z-uHi)/.011,2.)))*col.a*step(uLo,1.4)*step(-1.4,uHi)*step(uLo+.001,uHi);
  vec4 o=mix(vec4(lit,col.a),xx,inside); o.rgb+=vec3(.62,1.,.84)*edge*.9;
  if(uFront>.5) o*=texture2D(uDat,q(uv,vec2(1.,0.))).r;
  ${standing ? 'if(uHide>.5) o*=step(far(vDepth)-.05,far(texture2D(uDepth,gl_FragCoord.xy/uRes).r));' : ''}
  gl_FragColor=o*uOp;
}`

const over = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const

function mesh(geometry: THREE.PlaneGeometry, material: THREE.ShaderMaterial, order: number): Picture {
  const item = new THREE.Mesh(geometry, material)
  item.renderOrder = order
  item.frustumCulled = false
  return item
}

export function plate(map: THREE.Texture, data: THREE.Texture, order: number, kind: 'layer' | 'front' | 'standing' = 'layer'): Picture {
  const { left, right, bottom, top } = crop
  const standing = kind === 'standing'
  const geometry = new THREE.PlaneGeometry(right - left, top - bottom, ...(standing ? [132, 110] : [1, 1]))
  geometry.translate((left + right) / 2, (bottom + top) / 2, 0)
  const uniforms: Record<string, THREE.IUniform> = {
    uMap: { value: map },
    uDat: { value: data },
    uCrop: { value: new THREE.Vector4(left, right, bottom, top) },
    uPar: { value: new THREE.Vector2() },
    uSpot: { value: new THREE.Vector2(9, 9) },
    uOp: { value: 1 },
    uLo: { value: 9 },
    uHi: { value: 9 },
    uRip: { value: 0 },
    uTime: { value: 0 },
    uFront: { value: kind === 'front' ? 1 : 0 },
    uCut: { value: 0 },
    uTone: { value: new THREE.Color(1, 1, 1) },
  }
  if (standing) {
    Object.assign(uniforms, {
      uWalk: { value: new THREE.Matrix4() },
      uAt: { value: new THREE.Vector3() },
      uRight: { value: new THREE.Vector3() },
      uAhead: { value: new THREE.Vector3() },
      uUnit: { value: 1 },
      uFlat: { value: 1 },
      uDepth: { value: null },
      uRes: { value: new THREE.Vector2(1, 1) },
      uHide: { value: 0 },
    })
  }
  return mesh(geometry, new THREE.ShaderMaterial({ vertexShader: standing ? relief : plain, fragmentShader: surface(standing), uniforms, ...over }), order)
}

/** What stands behind: blurred by uBlur, darkened by uDim from the top down. */
export function backdrop(map: THREE.Texture, box: THREE.Vector4Tuple, order: number, taps: number): Picture {
  const geometry = new THREE.PlaneGeometry(box[1] - box[0], box[3] - box[2])
  geometry.translate((box[0] + box[1]) / 2, (box[2] + box[3]) / 2, 0)
  const material = new THREE.ShaderMaterial({
    ...over,
    vertexShader: plain,
    fragmentShader: /* glsl */ `precision highp float; varying vec2 vUv; uniform sampler2D uMap; uniform vec4 uCrop; uniform float uBlur,uDim,uTop,uOp; uniform vec2 uPar;
    void main(){ float wy=mix(uCrop.z,uCrop.w,vUv.y); vec2 uv=vUv+uPar*smoothstep(.60,.64,wy); vec4 c=vec4(0.);
      if(uBlur>.001){ float a=0., lod=log2(1.+uBlur*${taps > 10 ? '60' : '110'}.); for(int i=0;i<${taps};i++){ a+=2.399963; float r=sqrt((float(i)+.5)/${taps}.)*uBlur; vec4 s=textureLod(uMap,uv+vec2(cos(a),sin(a)*1.25)*r,lod); c+=vec4(s.rgb*s.rgb,s.a);} c/=${taps}.; c.rgb=sqrt(c.rgb);} else c=texture2D(uMap,uv);
      float k=mix(1.,uDim,mix(1.,smoothstep(.2,1.6,wy),uTop)); c.rgb=c.rgb*k+vec3(.018,.07,.055)*(1.-k)*.5; gl_FragColor=vec4(c.rgb*c.a,c.a)*uOp; }`,
    uniforms: {
      uMap: { value: map },
      uCrop: { value: new THREE.Vector4(...box) },
      uBlur: { value: 0 },
      uDim: { value: 1 },
      uTop: { value: 0 },
      uOp: { value: 1 },
      uPar: { value: new THREE.Vector2() },
    },
  })
  return mesh(geometry, material, order)
}

export function steam(octaves: number): Picture {
  const geometry = new THREE.PlaneGeometry(2.3, 3.1)
  geometry.translate(0, 1.45, 0)
  const material = new THREE.ShaderMaterial({
    ...over,
    blendDst: THREE.OneMinusSrcColorFactor,
    vertexShader: plain,
    uniforms: { uTime: { value: 0 }, uOp: { value: 1 } },
    fragmentShader: /* glsl */ `precision highp float; varying vec2 vUv; uniform float uTime,uOp;
    float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*41.3); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<${octaves};i++){ s+=a*n(p); p=p*2.03+vec2(7.1,3.7); a*=.5;} return s; }
    void main(){ vec2 p=vec2((vUv.x-.5)*2.3,vUv.y*3.1); float t=uTime*.16; float w=fb(vec2(p.x*1.1+3.,p.y*.7-t*1.5));
      float x=p.x+(w-.5)*(.35+p.y*.55); float body=fb(vec2(x*2.6,p.y*.95-t*3.1)+w*1.3); float wisps=smoothstep(.40,.86,body);
      float env=smoothstep(.0,.35,vUv.y)*smoothstep(1.,.25,vUv.y)*exp(-pow(x/(.42+p.y*.16),2.));
      float d=wisps*env*.62*uOp; vec3 c=mix(vec3(1.,.90,.78),vec3(.50,.92,.74),clamp(p.x*.7+.45+p.y*.18,0.,1.)); gl_FragColor=vec4(c*d,d); }`,
  })
  return mesh(geometry, material, 30)
}

/** The plane of light that goes down through the bowl. */
export function scanPlane(): Picture {
  const geometry = new THREE.PlaneGeometry(2.9, 2.9 * Math.sin(PITCH))
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uOp: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:
      'varying vec2 v; uniform float uOp; void main(){ float r=length(v); float a=smoothstep(1.,.94,r)*(.035+.12*pow(r,6.))+smoothstep(.012,.0,abs(r-.985))*.5; gl_FragColor=vec4(vec3(.42,1.,.76)*a*uOp,1.); }',
  })
  return mesh(geometry, material, 20)
}
