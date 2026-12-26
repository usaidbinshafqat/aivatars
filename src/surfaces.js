// Surfaces are named material recipes. Pattern + relief live in one shader, switched by `kind`,
// so every character shares the same few GPU programs.
import * as THREE from 'three';

const K = { smooth: 0, fiber: 1, knit: 2, clay: 3, wood: 4, stone: 5, magma: 6, scales: 7, ceramic: 8, brushed: 9, jelly: 10, paper: 11, sugar: 12, pearl: 13, leather: 14, ice: 15, ridges: 16, bark: 17 };

// rough, metal, coat (clearcoat), sheen, irid, relief (bump depth), scale (pattern size), shell (fur settings)
export const SURFACES = {
  vinyl:    { kind: 'smooth', rough: 0.42, coat: 0.5 },
  rubber:   { kind: 'smooth', rough: 0.7 },
  silicone: { kind: 'smooth', rough: 0.36, coat: 0.25, glow: 0.12 },
  gloss:    { kind: 'smooth', rough: 0.12, coat: 1 },
  glass:    { kind: 'smooth', rough: 0.03, coat: 1, opacity: 0.24 },
  plush:    { kind: 'fiber', rough: 1, relief: 0.4, shell: { length: 0.035, density: 95, layers: 14, wave: 0.5, gravity: 0.1 } },
  felt:     { kind: 'fiber', rough: 1, relief: 1, shell: { length: 0.014, density: 120, layers: 8, wave: 1.4, gravity: 0 } },
  velvet:   { kind: 'fiber', rough: 0.9, relief: 0.2, sheen: 1, shell: { length: 0.01, density: 150, layers: 6, wave: 0.2, gravity: 0 } },
  fur:      { kind: 'fiber', rough: 0.9, relief: 0.4, shell: { length: 0.1, density: 62, layers: 26, wave: 0.7, gravity: 0.55 } },
  shag:     { kind: 'fiber', rough: 0.85, relief: 0.4, shell: { length: 0.22, density: 34, layers: 34, wave: 1.3, gravity: 0.9 } },
  moss:     { kind: 'fiber', rough: 1, relief: 1, shell: { length: 0.03, density: 60, layers: 10, wave: 2, gravity: 0 } },
  knit:     { kind: 'knit', rough: 1, relief: 1, scale: 1 },
  clay:     { kind: 'clay', rough: 0.72, relief: 1 },
  wood:     { kind: 'wood', rough: 0.6, relief: 0.6, coat: 0.15 },
  bark:     { kind: 'bark', rough: 0.95, relief: 1 },
  stone:    { kind: 'stone', rough: 0.95, relief: 1 },
  magma:    { kind: 'magma', rough: 0.75, relief: 1 },
  scales:   { kind: 'scales', rough: 0.4, coat: 0.45, relief: 1 },
  ceramic:  { kind: 'ceramic', rough: 0.22, coat: 1, relief: 0.35 },
  metal:    { kind: 'brushed', rough: 0.34, metal: 1, relief: 0.35 },
  satin:    { kind: 'smooth', rough: 0.42, metal: 0.35, coat: 0.2 },
  chrome:   { kind: 'smooth', rough: 0.06, metal: 1 },
  jelly:    { kind: 'jelly', rough: 0.14, coat: 1, relief: 0.2, env: 0.55, rim: 0.2 },
  paper:    { kind: 'paper', rough: 0.95, relief: 0.35, flat: true },
  sugar:    { kind: 'sugar', rough: 0.6, coat: 0.3, relief: 0.8 },
  icing:    { kind: 'clay', rough: 0.38, coat: 0.5, relief: 0.35 },
  pearl:    { kind: 'pearl', rough: 0.2, coat: 1, irid: 1, metal: 0.25 },
  leather:  { kind: 'leather', rough: 0.55, coat: 0.2, relief: 0.8 },
  ice:      { kind: 'ice', rough: 0.1, coat: 1, relief: 0.6, opacity: 0.88 },
  pleats:   { kind: 'ridges', rough: 0.85, relief: 1 },
  light:    { kind: 'smooth', rough: 0.5, emit: 1.1 },
};
export const PAINTS = ['gradient', 'patch', 'spots', 'stripes', 'speckle', 'mottle'];
const MAXP = 12;

const VERT_HEAD = /* glsl */`
attribute vec3 aRest; attribute float aAo; attribute float aFur;
varying vec3 vRest; varying float vAo; varying float vShell; varying vec3 vNo;
#ifdef FUR
attribute float aShell; uniform vec4 uFur; uniform vec3 uDown; uniform float uTime;
float vh(vec3 p){ return fract(sin(dot(floor(p),vec3(12.98,78.23,37.71)))*43758.5); }
#endif
`;
const VERT_BODY = /* glsl */`
vRest=aRest; vAo=aAo; vShell=0.; vNo=objectNormal;
#ifdef FUR
vShell=aShell; float fl=uFur.x*aFur;
vec3 wv=vec3(sin(aRest.y*9.+aRest.z*7.),sin(aRest.z*8.+aRest.x*6.+2.),sin(aRest.x*9.+aRest.y*5.+4.));
vec3 bend=(uDown*uFur.w+wv*.16*uFur.z+vec3(sin(uTime*1.3+aRest.y*3.),0.,0.)*.03)*aShell*aShell;
transformed+=normalize(objectNormal+bend)*fl*aShell;
#endif
`;
const FRAG_HEAD = /* glsl */`
varying vec3 vRest; varying float vAo; varying float vShell; varying vec3 vNo;
uniform int uKind; uniform float uRelief, uScale, uGlow, uRim; uniform vec3 uCol2; uniform vec4 uFur;
uniform int uPN; uniform vec4 uPA[${MAXP}]; uniform vec4 uPB[${MAXP}]; uniform vec4 uPC[${MAXP}]; uniform vec4 uPD[${MAXP}];
float h1(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
vec3 h3(vec3 p){ return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453); }
float ns(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return ns(p)*.5+ns(p*2.03+3.)*.25+ns(p*4.1+7.)*.125+ns(p*8.2+1.)*.0625; }
vec3 vor(vec3 x){ vec3 n=floor(x),f=fract(x); float a=9.,b=9.,id=0.;
 for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec3 g=vec3(i,j,k),o=h3(n+g); float d=length(g+o-f);
  if(d<a){b=a;a=d;id=o.x;} else if(d<b)b=d; } return vec3(a,b,id); }
float edge(vec3 x){ vec3 v=vor(x); return v.y-v.x; }

vec3 paint(vec3 c, vec3 p){
 for(int i=0;i<${MAXP};i++){ if(i>=uPN)break;
  vec4 A=uPA[i],B=uPB[i],C=uPC[i],D=uPD[i]; int t=int(A.w+.5); float m=1.;
  vec3 q=(p-B.xyz)/C.xyz; float s=max(B.w,.02), r=length(q);
  float reg=C.x>50.?1.:1.-smoothstep(1.-s,1.+s,r+(ns(p*9.)-.5)*.12*step(.05,s));
  if(t==1) m=reg;
  else if(t==0) m=smoothstep(D.y,D.z,p.y+(ns(p*4.)-.5)*.12);
  else if(t==2){ vec3 v=vor(p*D.x+D.w); m=reg*(1.-smoothstep(D.y-.06,D.y+.06,v.x)); }
  else if(t==3){ float w=(D.w<.5?p.x:D.w<1.5?p.y:D.w<2.5?p.z:atan(p.x,p.z)*.5)+(ns(p*5.)-.5)*D.z; float a=abs(fract(w*D.x)-.5)*2.; m=reg*(1.-smoothstep(D.y-.09,D.y+.09,a)); }
  else if(t==4){ vec3 v=vor(p*D.x+D.w); m=reg*(1.-smoothstep(.1,.24,v.x))*step(v.z,D.y); }
  else m=reg*smoothstep(.36,.62,fbm(p*D.x+D.w));
  c=mix(c,A.xyz,clamp(m,0.,1.)*C.w);
 } return c; }

void surf(vec3 p, inout vec3 c, out float h, out float ro, out vec3 em){
 h=0.; ro=0.; em=vec3(0.); float s=uScale;
 if(uKind==1){ h=ns(p*70.*s)*.006+ns(p*24.*s)*.006; c*=.9+.2*ns(p*40.*s); }
 else if(uKind==2){ float N=34.*s, a=atan(p.x,p.z)/6.28318*N, rad=length(p.xz), row=p.y*20.*s;
  float col=fract(a)-.5; float v=row-abs(col)*1.15; float rr=fract(v)-.5;
  float strand=(1.-smoothstep(.1,.5,abs(rr)))*(1.-smoothstep(.30,.5,abs(col)))*smoothstep(0.,.1,abs(col)); float ply=sin((v*1.+abs(col)*2.6)*18.)*.12;
  h=(strand+ply*strand)*.02*smoothstep(0.02,.16,rad); c*=mix(.52,1.1,strand)*(1.+ply*.5); }
 else if(uKind==3){ h=fbm(p*5.*s)*.03+ns(p*22.*s)*.002; float f=smoothstep(.62,.7,ns(p*3.3+9.)); h+=f*sin(length(p.xy-floor(p.xy*2.)*.5)*150.)*.0009; c*=.95+.1*fbm(p*6.); }
 else if(uKind==4){ float g=ns(vec3(p.x*14.,p.y*1.6,p.z*14.)*s), r=sin((length(p.xz+vec2(.12*ns(p*2.)))*34.+g*5.)*s); c=mix(c,uCol2,smoothstep(-.2,.9,r)*.45+g*.25); h=g*.008+r*.0012; ro=(g-.5)*.2; }
 else if(uKind==17){ float a=atan(p.x,p.z)*3.4*s; float g=fbm(vec3(p.x*5.,p.y*2.4,p.z*5.)*s), r=abs(fract(a*1.1+g*3.2)-.5)*2.; float cr=smoothstep(.0,.5,r)*(.75+.25*smoothstep(.1,.3,abs(fract(p.y*2.3*s+g*2.)-.5))); h=cr*.03+fbm(p*16.)*.02; c=mix(uCol2,c,cr)*(.72+.6*fbm(p*9.*s)); }
 else if(uKind==5){ float f=fbm(p*6.*s); h=f*.035+ns(p*40.)*.004; c*=.68+.62*f; c*=.92+.16*step(.5,ns(p*60.)); }
 else if(uKind==6){ vec3 w=p+.09*vec3(ns(p*5.),ns(p*5.+4.),ns(p*5.+8.)); float e=edge(w*3.1*s); float cr=1.-smoothstep(.015,.10,e); h=smoothstep(0.,.25,e)*.04+fbm(p*14.)*.025; c*=.7+.6*fbm(p*8.);
  float hot=.55+.6*ns(p*2.+4.); em=mix(uCol2,vec3(1.,.75,.25),pow(cr,3.)*.7)*cr*hot*2.4+uCol2*.10*(1.-smoothstep(.05,.45,e)); ro=.1; }
 else if(uKind==7){ float N=22.*s, a=atan(p.x,p.z)/6.28318*N, r=p.y*9.*s; float d=9.,id=0.; 
  for(int j=0;j<2;j++){ float row=floor(r)+float(j); vec2 q=vec2(fract(a+mod(row,2.)*.5)-.5,(r-row)-.0); float k=length(vec2(q.x*1.15,(q.y+.05)*.62)); float m=k-.62; if(m<0.&&d>8.){d=m;id=h1(vec3(floor(a+mod(row,2.)*.5),row,3.));} }
  float t=clamp(-d/.62,0.,1.); h=t*.022*smoothstep(.02,.15,length(p.xz)); c*=mix(.5,1.08,smoothstep(0.,.3,t))*(.86+.28*id); }
 else if(uKind==8){ float e=edge(p*5.5*s); float cr=1.-smoothstep(.0,.022,e); c=mix(c,uCol2,cr*.5); h=-cr*.002+ns(p*3.)*.01; }
 else if(uKind==9){ float g=ns(vec3(p.x*2.,p.y*210.,p.z*2.)*s); h=g*.0007; ro=(g-.5)*.05; c*=.98+.03*g; c*=.92+.1*fbm(p*3.); }
 else if(uKind==10){ vec3 v=vor(p*6.*s); float b=smoothstep(.16,.10,v.x)*step(v.z,.45); c=mix(c,c*1.5+.1,b*.55); h=ns(p*5.)*.012; }
 else if(uKind==11){ h=ns(p*90.)*.0022+ns(vec3(p.x*30.,p.y*120.,p.z*30.))*.0012; c*=.95+.09*ns(p*45.); }
 else if(uKind==12){ vec3 v=vor(p*30.*s); h=(1.-v.x)*.012; em=vec3(step(.93,v.z)*smoothstep(.35,.0,v.x))*.7; c*=.92+.16*v.z; ro=v.z*.3; }
 else if(uKind==13){ h=ns(p*4.)*.008; c*=.93+.14*ns(p*3.); }
 else if(uKind==14){ float e=edge(p*17.*s); h=smoothstep(0.,.3,e)*.011; c*=.8+.25*smoothstep(0.,.25,e); }
 else if(uKind==15){ float e=edge(p*2.6*s+ns(p*3.)*.3); c=mix(c,vec3(1.),(1.-smoothstep(0.,.05,e))*.65); h=fbm(p*4.)*.03; c+=.12*fbm(p*7.); }
 else if(uKind==16){ float r=sin(atan(p.x,p.z)*26.*s); h=r*.014; c*=.84+.18*r; }
 h*=uRelief; }

vec3 bump(vec3 vp, vec3 N, float h){ vec3 sx=dFdx(vp), sy=dFdy(vp); vec2 d=vec2(dFdx(h),dFdy(h)); d*=1.-smoothstep(vec2(1.),vec2(1.9),abs(d)/max(vec2(length(sx),length(sy)),1e-6)); // drop jumps between scales
 vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1); vec3 g=sign(det)*(d.x*r1+d.y*r2); return normalize(abs(det)*N-g); }
`;
const FRAG_COLOR = /* glsl */`
#include <color_fragment>
float tint=0.;
if(diffuseColor.a<.4){ float hi=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)), lo=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)); tint=smoothstep(.55,.8,(hi-lo)/max(hi,.02)); diffuseColor.rgb*=mix(.4,1.,tint); diffuseColor.a=mix(diffuseColor.a,.9,tint); } // clear glass shows only reflections, coloured glass is stained and softly lit from inside
float sH=0.,sRo=0.; vec3 sEm=vec3(0.); vec3 rp=vRest;
diffuseColor.rgb=paint(diffuseColor.rgb,rp);
#ifdef FUR
{ vec3 w=vec3(ns(rp*11.),ns(rp*11.+5.),ns(rp*11.+9.))-.5;
  vec3 q=(rp+w*.05*uFur.z*vShell*vShell)*uFur.y; q+=(vec3(ns(q*.8),ns(q*.8+5.),ns(q*.8+9.))-.5)*1.5; vec3 cell=floor(q); float r=h1(cell+.5), r2=h1(cell+7.3);
  vec3 f=fract(q)-.5-(h3(cell)-.5)*.4; vec3 nn=normalize(vNo); f-=nn*dot(f,nn);
  float len=.35+.65*r; if(vShell>len || length(f)>.62*(1.-pow(vShell/len,1.6))+.04) discard;
  diffuseColor.rgb*=mix(mix(.78,.42,smoothstep(.02,.07,uFur.x)),mix(1.06,1.18,smoothstep(.02,.07,uFur.x)),pow(vShell,.8))*(1.+(r2-.5)*mix(.12,.4,smoothstep(.02,.07,uFur.x))); }
#else
surf(rp,diffuseColor.rgb,sH,sRo,sEm);
#endif
{ vec3 a=vec3(vAo); diffuseColor.rgb*=mix(a,vec3(1.),clamp(diffuseColor.rgb,0.,1.)*.45*vAo); }
`;

export function resolveSurface(s) {
  const o = typeof s === 'string' ? { type: s } : { ...(s ?? { type: 'vinyl' }) };
  const base = SURFACES[o.type] ?? SURFACES.vinyl, shell = base.shell && { ...base.shell, ...(o.fur ?? {}) };
  return { ...base, ...o, shell };
}
export const surfaceKey = (s) => JSON.stringify(s ?? 'vinyl');

function paintUniforms(layers) {
  const v = () => Array.from({ length: MAXP }, () => new THREE.Vector4());
  const A = v(), B = v(), C = v(), D = v(), axis = { x: 0, y: 1, z: 2, around: 3 };
  layers.slice(0, MAXP).forEach((l, i) => {
    const c = new THREE.Color(l.color), s = Array.isArray(l.size) ? l.size : l.size ? [l.size, l.size, l.size] : [99, 99, 99], at = l.at ?? [0, 0, 0];
    A[i].set(c.r, c.g, c.b, PAINTS.indexOf(l.type)); B[i].set(at[0], at[1], at[2] ?? 0, l.soft ?? 0.15); C[i].set(s[0], s[1], s[2] ?? s[0], l.strength ?? 1);
    if (l.type === 'gradient') D[i].set(0, l.from ?? -0.5, l.to ?? 0.5, 0);
    else if (l.type === 'spots') D[i].set(l.scale ?? 4, l.amount ?? 0.35, 0, l.seed ?? 0);
    else if (l.type === 'stripes') D[i].set(l.scale ?? 4, l.amount ?? 0.4, l.wobble ?? 0.06, axis[l.axis ?? 'y']);
    else D[i].set(l.scale ?? (l.type === 'speckle' ? 14 : 5), l.amount ?? 0.6, 0, l.seed ?? 0);
  });
  return { uPN: { value: Math.min(layers.length, MAXP) }, uPA: { value: A }, uPB: { value: B }, uPC: { value: C }, uPD: { value: D } };
}

export const clock = { value: 0 };

// Returns { skin, fur } materials for a surface with paint layers applied.
export function makeMaterial(surface, layers = [], { color } = {}) {
  const s = resolveSurface(surface);
  const flat = layers.flatMap((l) => (l.mirror && l.at ? [l, { ...l, at: [-l.at[0], l.at[1], l.at[2]] }] : [l]));
  const uniforms = {
    uKind: { value: K[s.kind] }, uRelief: { value: s.relief ?? 1 }, uScale: { value: s.scale ?? 1 }, uGlow: { value: s.glow ?? s.emit ?? 0 }, uRim: { value: s.rim ?? 0.5 },
    uCol2: { value: new THREE.Color(s.color2 ?? { wood: '#7a4422', bark: '#2e1c12', magma: '#ff4a10', ceramic: '#8c9aa6' }[s.kind] ?? '#888888') },
    uTime: clock, uDown: { value: new THREE.Vector3(0, -1, 0) },
    uFur: { value: new THREE.Vector4(s.shell?.length ?? 0, s.shell?.density ?? 60, s.shell?.wave ?? 0, s.shell?.gravity ?? 0) }, ...paintUniforms(flat),
  };
  const build = (fur) => {
    const Cls = fur ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial;
    const m = new Cls({ color: color ?? '#ffffff', vertexColors: !color, roughness: s.rough ?? 0.5, metalness: s.metal ?? 0, flatShading: !!s.flat });
    if (!fur) {
      m.envMapIntensity = s.env ?? 1; m.clearcoat = s.coat ?? 0; m.clearcoatRoughness = 0.12;
      if (s.irid) { m.iridescence = 1; m.iridescenceIOR = 1.9; m.iridescenceThicknessMaximum = 240; }
      if (s.sheen) { m.sheen = 1; m.sheenRoughness = 0.4; m.sheenColor.set('#ffffff'); }
      if (s.opacity && s.opacity < 1) { m.transparent = true; m.opacity = s.opacity; }
    }
    m.defines = { ...(m.defines ?? {}), ...(fur ? { FUR: 1 } : {}) };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
        .replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+sRo,.03,1.);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifndef FUR\nnormal=bump(-vViewPosition,normal,sH);\n#endif')
        .replace('#include <opaque_fragment>', 'if(diffuseColor.a<.99&&uKind!=10) diffuseColor.a=clamp(max(diffuseColor.a,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))),0.,1.);\n#include <opaque_fragment>')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float fr=1.-saturate(dot(normal,normalize(vViewPosition))); vec3 base=diffuseColor.rgb;
            totalEmissiveRadiance+=sEm+base*pow(fr,2.6)*uRim*(.35+.65*vAo);
            if(uGlow>0.) totalEmissiveRadiance+=base*uGlow;
            if(uKind==10||uKind==15){ vec3 deep=base*base; float back=saturate(dot(normal,normalize(vec3(.5,-.6,.3)))); totalEmissiveRadiance+=mix(deep,base,.5)*(pow(back,1.5)*.85+pow(fr,1.8)*.7); diffuseColor.rgb=mix(deep*.8,base,.2+.6*fr)*.75; }
            if(tint>0.) totalEmissiveRadiance+=base*tint*(.28+.4*fr);
            if(uKind==13){ vec3 ir=.5+.5*cos(6.28318*(fr*1.1+vRest.y*.35+vec3(0.,.33,.67))); totalEmissiveRadiance+=ir*.16*(.3+fr); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.55+ir*.9),.6); } }`);
    };
    m.customProgramCacheKey = () => 'avatar1' + (fur ? 'f' : 's');
    m.userData.uniforms = uniforms;
    return m;
  };
  return { skin: build(false), fur: s.shell && s.shell.length > 0 ? build(true) : null, surface: s, uniforms };
}
