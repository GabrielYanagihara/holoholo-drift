// What the wheels roll on and what lies beside it: asphalt with its stones, cracks, seams, patches and puddles, the gravel edge, earth, rock and meadow.
import { THREE, U, COMMON_F, WETNESS, mat, hex, clamp, sst, sin, abs, sign, floor, max } from './common.js';
import { LIT } from './light.js';
import { RHW, SPAN } from './path.js';
import { full, draw } from './sky.js';
import { ROLL } from './wheels.js';
import { stage } from './stage.js';

// photographs of asphalt, mossy boulders and a cliff (Poly Haven, CC0), each file two pictures side by side. they are cut apart and prepared on the graphics chip
const files = {}, TEX = new URL('../tex/', import.meta.url).href;
const picture = (n, f) => files[n] ||= (async () => { for (let i = 0; ; i++) try { const t = await new THREE.TextureLoader().loadAsync(TEX + n + '.webp'); t.colorSpace = THREE.NoColorSpace; f(t); files['$' + n] = t; return t; } catch (e) { if (i > 1) { files[n] = null; throw Error('picture ' + n); } await new Promise(r => setTimeout(r, 600)); } })();
export const pictures = c => Promise.all([...['asphalt', 'rock'].map(n => picture(n, t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; })), ...covers(c).map(n => picture(n, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 6; }))]);

// ---------- what lies beside the road, and drifts onto it, where it is not meadow
// ground.cover: 'grass' (or nothing), 'sand', 'dirt', 'cinder', 'lava', or [left, right]. cover2 and mix (0..1): patches of a second one, also [left, right]. verge and vergeW: the first few metres beside the road.
// ground.drift: how far loose stuff reaches onto the asphalt (1: tongues of up to two metres). unpaved: 1, no asphalt and no lines. sand, dirt, cinder, lava: colours of their own.
// or a land says it place by place: coverAt(s, u, path) -> { sand, dirt, cinder, lava } from 0 to 1, what is missing is grass (then ground.covers lists the ones it uses)
export const COVERS = ['sand', 'dirt', 'cinder', 'lava'];
const TONE = { sand: '#bea374', dirt: '#9c5236', cinder: '#6d453a', lava: '#3d3c41' }, MEAN = { sand: '#f2cda0', dirt: '#a43c21', cinder: '#7f3e31', lava: '#43424b' }, REACH = [1, .62, .75, .22];
export const toneOf = (c, n) => c.ground[n] || TONE[n];
const pair = v => Array.isArray(v) ? v : [v, v], covers = c => { const G = c?.ground || {}; return G.covers || (c?.coverAt ? COVERS : COVERS.filter(n => [G.cover, G.cover2, G.verge].some(v => pair(v).includes(n)))); };
const patchy = (s, u) => .5 + .27 * sin(s * .047 + 1.7 * sin(u * .11 + s * .019)) + .23 * sin(u * .23 + s * .083 + 2);
// the weights of the four at a place beside the road
export function coverOf(c, s, u, path, o = [0, 0, 0, 0]) {
  o[0] = o[1] = o[2] = o[3] = 0; if (c.coverAt) { const w = c.coverAt(s, u, path) || {}; let t = 0; for (let i = 0; i < 4; i++) t += o[i] = max(0, w[COVERS[i]] || 0); if (t > 1) for (let i = 0; i < 4; i++) o[i] /= t; return o; }
  const G = c.ground, k = u < 0 ? 0 : 1, a = COVERS.indexOf(pair(G.cover)[k]), b = G.cover2 ? COVERS.indexOf(pair(G.cover2)[k]) : -2, v = G.verge ? COVERS.indexOf(pair(G.verge)[k]) : -2, m = b === -2 ? 0 : sst(-.16, .16, patchy(s, u) - 1 + (pair(G.mix)[k] ?? .4));
  if (a >= 0) o[a] += 1 - m; if (b >= 0) o[b] += m; if (v !== -2) { const w = (pair(G.vergeW)[k] ?? 2.6) * (.55 + .9 * patchy(s * 1.7, 0)), t = sst(w + .7, w - .3, abs(u) - RHW - .45); for (let i = 0; i < 4; i++) o[i] *= 1 - t; if (v >= 0) o[v] += t; } return o;
}
// the asphalt is counted anew at every measuring point of a road without an end (see world.js)
const zero = s => floor(max(0, floor(s / SPAN)) * SPAN / 5.2) * 5.2, tongue = (e, s) => { const q = e * 17; return .5 + .29 * sin(s * .31 + q + 1.9 * sin(s * .083 + q)) + .21 * sin(s * .87 + q * 1.7 + 1.1 * sin(s * .21)); }, drift = c => c.ground.drift ?? .7;
// how thick it lies on the road at a place, 0 to 1. the shader asks the same (LOOSE)
export function looseAt(c, s, u, path) { if (c.ground.unpaved) return 1; const e = u < 0 ? -1 : 1, w = coverOf(c, s, e * 4.9, path, TMP), k = tongue(e, s - zero(s)); let t = 0; for (let i = 0; i < 4; i++) t += w[i] * REACH[i]; const far = t * drift(c) * (.28 + 2.3 * k * k), d = 4.15 - abs(u); return far < .03 ? 0 : sst(far + .1, far * .35, d); }
const TMP = [0, 0, 0, 0], live = { path: null, wet: null };
export const onRoad = (path, wet) => { live.path = path; live.wet = wet; };   // the road that is being ridden, and where it is wet
// what lies at a place: asphalt, gravel, sand, dirt, cinder, lava, grass or water
export function surfaceAt(c, s, u, path = live.path) {
  const a = abs(u), h = path?.half ?? RHW, top = () => { let k = -1, m = .3; for (let i = 0; i < 4; i++) if (TMP[i] > m) { m = TMP[i]; k = i; } return k < 0 ? null : COVERS[k]; };
  if (a < h + .3) { if (c.ground.unpaved && path === live.path && live.wet?.(s, u) > .3) return 'water'; const l = looseAt(c, s, u, path); if (l > .45) { if (c.ground.unpaved) coverOf(c, s, u, path, TMP); const n = top(); if (n) return n; } if (path === live.path && live.wet?.(s, u) > .3) return 'water'; return a > RHW + .05 && !c.ground.unpaved ? 'gravel' : c.ground.unpaved ? 'dirt' : 'asphalt'; }
  coverOf(c, s, u, path, TMP); return top() || (a < h + .85 ? 'gravel' : 'grass');
}
// the weights as a picture for the graphics chip: a dot for every four metres along, and across closer together near the road. on a road without an end it is a wheel that is painted ahead of her
const LONG = 4096, CW = 1024, CH_ = 64;
export function coverMap(c, path) {
  const n = covers(c).length || c.coverAt, D = new Uint8Array(n ? CW * CH_ * 4 : 4), t = new THREE.DataTexture(D, n ? CW : 1, n ? CH_ : 1); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; let done = -120; const w = [0, 0, 0, 0];
  const fill = (a, b) => { if (!n) return; for (let s = floor(a / 4) * 4; s < b; s += 4) { const x = ((Math.round((s - zero(s)) / 4) % CW) + CW) % CW; for (let j = 0; j < CH_; j++) { const q = (j + .5) / CH_ * 2 - 1; coverOf(c, s, sign(q) * q * q * 70, path, w); const k = (j * CW + x) * 4; for (let i = 0; i < 4; i++) D[k + i] = w[i] * 255; } } t.needsUpdate = true; };
  return { t, fill, start() { done = -120; }, ahead(s) { if (s + 640 > done + 100) { fill(done, s + 760); done = s + 760; } } };
}
const lin1 = h => { const c = hex(h); return [c.r ** 2.2, c.g ** 2.2, c.b ** 2.2]; };
const PAPER = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); PAPER.needsUpdate = true; const NOTHING = new THREE.DataTexture(new Uint8Array(4), 1, 1); NOTHING.needsUpdate = true;
const coverUni = C => ({ uCov: { value: NOTHING }, uDrift: { value: drift(C) }, uLoose: { value: C.ground.unpaved ? 1 : 0 }, uCovT: { value: COVERS.map(n => covers(C).includes(n) && files['$' + n] || PAPER) }, uCovK: { value: COVERS.map(n => { const a = lin1(toneOf(C, n)), b = lin1(MEAN[n]); return new THREE.Vector3(a[0] / b[0], a[1] / b[1], a[2] / b[2]); }) } });
const COVER = /* glsl */`
uniform sampler2D uCov,uCovT[4];uniform vec3 uCovK[4];uniform float uDrift,uLoose;
// sand, dirt, cinder, lava at u metres across and s along
vec4 coverT(float u,float s){return texture2D(uCov,vec2((s+2.)/${LONG}.,.5+.5*sign(u)*sqrt(min(abs(u),70.)/70.)));}
float tongue(float e,float s){float q=e*17.;return .5+.29*sin(s*.31+q+1.9*sin(s*.083+q))+.21*sin(s*.87+q*1.7+1.1*sin(s*.21));}
float loose(float u,float s,vec4 w,float rag){float e=u<0.?-1.:1.,k=tongue(e,s),far=dot(w,vec4(${REACH.join(',')}))*uDrift*(.28+2.3*k*k),d=4.15-abs(u)+rag;return far<.03?0.:smoothstep(far+.1,far*.35,d);}
vec3 one(sampler2D t,vec2 p,float z,float m,vec2 dx,vec2 dy){const mat2 R=mat2(.57,.82,-.82,.57);vec3 c=textureGrad(t,p/z,dx/z,dy/z).rgb;
#ifndef LITE
 c=mix(c,textureGrad(t,R*p/(z*1.43)+.31,R*dx/(z*1.43),R*dy/(z*1.43)).rgb,m);
#endif
 return c;}
// their colour in real light, and in a how high they stand. the higher ones look out between the others
vec4 cover(vec4 w,vec2 p,float m){vec2 dx=dFdx(p),dy=dFdy(p);vec4 r=vec4(0.);float t=0.;vec3 c;float l,k;
 if(w.x>.004){c=one(uCovT[0],p,2.7,m,dx,dy);l=c.g;k=w.x*(.4+l);c=pow(c,vec3(2.2))*c.g*c.g*1.06*uCovK[0];r+=vec4(mix(vec3(dot(c,vec3(.3,.6,.1))),c,.80),l)*k;t+=k;}
 if(w.y>.004){c=one(uCovT[1],p,3.1,m,dx,dy);l=dot(c,vec3(.4,.5,.1))*1.5;k=w.y*(.4+l);r+=vec4(pow(c,vec3(2.2))*uCovK[1],l)*k;t+=k;}
 if(w.z>.004){c=one(uCovT[2],p,1.6,m,dx,dy);l=dot(c,vec3(.33))*1.4;k=w.z*(.4+l);r+=vec4(pow(c,vec3(2.2))*uCovK[2],l)*k;t+=k;}
 if(w.w>.004){c=one(uCovT[3],p,5.2,m,dx,dy);l=dot(c,vec3(.33))*1.8;k=w.w*(.4+l);r+=vec4(pow(c,vec3(2.2))*uCovK[3],l)*k;t+=k;}
 return r/max(t,1e-3);}
`;
U.uNoise ||= { value: null };
export function bakeGround(R, lite, course) {
  const S = 1024, make = () => new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: lite ? 2 : 6 }), put = (t, frag) => { const o = make(); draw(R, full('precision highp float;varying vec2 vUv;uniform sampler2D uT;const float P=1./1024.;vec4 L(vec2 q){return texture2D(uT,vec2(clamp(fract(q.x),P,1.-P)*.5,fract(q.y)));}vec4 Q(vec2 q){return texture2D(uT,vec2(clamp(fract(q.x),P,1.-P)*.5+.5,fract(q.y)));}' + frag, { uT: { value: t } }), o, false); return o; };
  const T = {
    // colour of the stones against the average of all of them, and how high they stand
    stone: put(files.$asphalt, 'void main(){vec3 c=L(vUv).rgb/vec3(.565,.498,.447);gl_FragColor=vec4(c*.5,Q(vUv).r);}'),
    // which way they face, and how deep the holes between them are
    grain: put(files.$asphalt, 'float h(vec2 q){return Q(q).r;}void main(){vec2 d=vec2(h(vUv-vec2(P,0.))-h(vUv+vec2(P,0.)),h(vUv-vec2(0.,P))-h(vUv+vec2(0.,P)));float m=0.;for(int i=0;i<8;i++){float a=float(i)*.785;m+=h(vUv+vec2(cos(a),sin(a))*P*7.);}gl_FragColor=vec4(d*1.5+.5,clamp(.5+(h(vUv)-m/8.)*1.4,0.,1.),1.);}'),
    moss: put(files.$rock, 'void main(){vec3 c=L(vUv).rgb;gl_FragColor=vec4(c,dot(c,vec3(.33)));}'),
    cliff: put(files.$rock, 'void main(){vec3 c=Q(vUv).rgb;float l=dot(c,vec3(.3,.55,.15));gl_FragColor=vec4(mix(vec3(l),c,.35),l);}'),
  };
  // clouds of noise, reckoned once: red and green four layers of it, blue and alpha one. they repeat every sixteen cells
  T.noise = (() => { const o = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 1 }); draw(R, full(`precision highp float;varying vec2 vUv;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float v(vec2 p,float n,float k){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define H(a) h(mod(i+a,n)+k)
     return mix(mix(H(vec2(0.)),H(vec2(1.,0.)),f.x),mix(H(vec2(0.,1.)),H(vec2(1.)),f.x),f.y);}
    float b(vec2 p,float k){float a=.5,r=0.,n=16.;for(int i=0;i<4;i++){r+=a*v(p*n,n,k+float(i)*7.3);n*=2.;a*=.5;}return r/.9375;}void main(){gl_FragColor=vec4(b(vUv,1.7),b(vUv,41.3),v(vUv*16.,16.,5.1),v(vUv*16.,16.,23.9));}`, {}), o, false); return o; })(); U.uNoise.value = T.noise.texture;
  return { ...T, dispose() { for (const k in T) T[k].dispose(); } };
}

// what each road is made of. tar: the asphalt. paint: its lines. earth, stone: the bare ground. grass: in the depth of the meadow, its body, its tips, dry straw. drain: concrete gutters on both sides
export const ROAD_V = 'attribute vec2 aR;varying vec2 vR;varying vec3 vW,vN;void main(){vR=aR;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);}';
// shadows of clouds wander over the far land. near her the sun always shines
export const CLOUDY = 'uniform sampler2D uNoise;float fb(vec2 p){return texture2D(uNoise,p*.0625).r;}float fb2(vec2 p){return texture2D(uNoise,p*.0625).g;}float vb(vec2 p){return texture2D(uNoise,p*.0625).b;}float vb2(vec2 p){return texture2D(uNoise,p*.0625).a;}float cloudy(vec3 w,float d){return mix(1.,mix(.30,1.,smoothstep(.40,.56,fb(w.xz*.0075+vec2(uTime*.006,2.)))),smoothstep(45.,150.,d));}';

const ROAD_F = COMMON_F + WETNESS + LIT + CLOUDY + ROLL + /* glsl */`
varying vec2 vR;varying vec3 vW,vN;`+COVER+`uniform sampler2D uMir,uStone,uGrain;uniform float uStyle;uniform vec2 uRes;uniform vec3 uTar,uEarth,uWater,uLine,uMeadow;uniform vec4 uRide,uGl;uniform float uFin,uDrain,uFilm;
// how far a place is from the nearest crack: the borders of cells that lie crooked
float crack(vec2 p){p+=.60*(texture2D(uNoise,p*.0813).rg-.5)+.30*(texture2D(uNoise,p*.44).rg-.5);vec2 i=floor(p),f=fract(p);float a=9.,b=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=i+g,o=g+vec2(h21(c),h21(c+17.3))-f;float d=dot(o,o);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}
void main(){float u=vR.x,s=vR.y,au=abs(u);vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;vec3 N=normalize(vN);
 float near=smoothstep(34.,6.,dist);
 vec3 px=dFdx(vW),py=dFdy(vW);vec2 rx=dFdx(vR),ry=dFdy(vR);vec3 T=normalize((px*ry.y-py*rx.y)*sign(rx.x*ry.y-rx.y*ry.x)),B=cross(T,N);
 // stones: the same photograph twice, turned and stretched, so that it never shows where it begins again
 vec2 q=vR/1.55,q2=mat2(.62,.78,-.78,.62)*vR/1.93+.37;float mx=smoothstep(.40,.60,vb(vR*vec2(.9,.55)+4.));
#ifdef LITE
 vec4 st=texture2D(uStone,q),ga=texture2D(uGrain,q);vec2 g=(ga.xy-.5)*2.;float cav=ga.z,h=st.a;
#else
 vec4 st=mix(texture2D(uStone,q),texture2D(uStone,q2),mx);vec4 ga=texture2D(uGrain,q),gb=texture2D(uGrain,q2);vec2 g=mix(ga.xy-.5,mat2(.62,-.78,.78,.62)*(gb.xy-.5),mx)*2.;float cav=mix(ga.z,gb.z,mx),h=st.a;
#endif
 vec4 na=texture2D(uNoise,vec2(u*.8,s*.11)*.0625),nb=texture2D(uNoise,(vR*vec2(2.1,1.3)+7.)*.0625),nc=texture2D(uNoise,vec2(s*.05,s*.021+.3)*.0625),nd=texture2D(uNoise,(vR*vec2(6.8,1.4)+3.)*.0625);vec4 ne=texture2D(uNoise,vec2(s*.45,2.)*.0625),nf=texture2D(uNoise,vec2(s*2.7,7.)*.0625);float big=na.r,mid=nb.r,dust=nb.g;
 // two wheel tracks in every lane: polished and a little darker, with a line of old oil between them
 float lane=abs(au-1.95),track=smoothstep(.40,.10,abs(lane-.76)),oil=smoothstep(.42,.0,lane)*smoothstep(.30,.62,na.g);
 vec3 c=st.rgb*2.;c=mix(vec3(dot(c,vec3(.33))),c,.55);c=pow(c,vec3(1.35));vec3 a=lin(uTar)*c;
 a*=.74+.52*big;a*=1.+.16*(mid-.5);a*=1.-.10*track-.20*oil;a*=mix(1.,.50+cav,near*.9);
 float rough=.62-.16*track-.10*oil,bump=mix(.95,.55,track),seal=0.;
 // where the road was opened and closed again: newer, darker, with a seam of tar round it
 {float id=floor(s/31.),r=h21(vec2(id,3.7)),z=s-(id+.18+.4*h21(vec2(id,9.1)))*31.,L=2.2+5.5*h21(vec2(id,5.3)),x=u-(r<.31?-1.98:1.92),w=.72+.75*h21(vec2(id,1.9));if(r<.62){vec2 e=abs(vec2(x,z-L*.5))-vec2(w,L*.5)+.035*(mid-.5);float d=max(e.x,e.y);float in_=smoothstep(.01,-.01,d);a*=mix(1.,.70+.25*r,in_);rough=mix(rough,.55,in_);seal=smoothstep(.035,.018,abs(d))*step(.25,nb.b);}}
 // seams of tar along and across
 {float w1=.06*(ne.b-.5)+.03*(nf.b-.5),on1=smoothstep(.42,.50,nc.b),on2=smoothstep(.50,.58,nc.a);float tw=.012+.010*ne.a;seal=max(seal,smoothstep(tw+.008,tw-.004,abs(u+.31+w1))*on1);seal=max(seal,smoothstep(tw+.008,tw-.004,abs(u-2.02-w1*2.2))*on2);
  float id=floor(s/19.),z=s-(id+.2+.6*h21(vec2(id,1.3)))*19.+.10*(nb.a-.5)+.05*(nd.b-.5);if(h21(vec2(id,8.8))<.45)seal=max(seal,smoothstep(.030,.013,abs(z)));}
 float ck=0.;
#ifndef LITE
 if(dist<46.){float zone=smoothstep(.55,.68,fb(vR*vec2(.42,.12)+19.));zone=max(zone,smoothstep(3.1,3.7,au)*smoothstep(.45,.6,ne.r)*.8);if(zone>.01){float d=crack(vR*vec2(2.3,1.9));float w=.012+dist*.0016;ck=smoothstep(w+.018,w*.3,d)*zone*smoothstep(46.,20.,dist)*smoothstep(.30,.55,nb.b);}}
#endif
 a*=1.-.72*ck;a=mix(a,lin(uTar)*.22,seal*mix(.55,.9,ne.g));rough=mix(rough,.34,seal);bump*=1.-.8*seal;
 // painted lines, worn where the wheels cross them, with the high stones showing through first. American ones: yellow between the two directions, white at the edges
 float fw=fwidth(u)*.7+.003,rag=.022*(h-.5)*near,pave=1.-uLoose;
 float dash=smoothstep(.31+fwidth(s)*.1,.31,fract(s/10.4)),two=abs(au-.125),yl=uStyle<.5?smoothstep(.062+fw,.062-fw,two+rag):uStyle<1.5?smoothstep(.065+fw,.065-fw,au+rag)*dash:uStyle<2.5?smoothstep(.062+fw,.062-fw,two+rag)*(u<0.?1.:dash):0.;
 float wl=smoothstep(.07+fw,.07-fw,abs(au-${RHW.toFixed(2)}+.16)+rag)*step(uStyle,3.5);vec3 ln=mix(lin(uLine)*vec3(.92,.86,.8),mix(vec3(.74,.74,.71),vec3(1.,.46,.05),uSnow),step(1.,au));
 float wear=smoothstep(.22,.46,nd.r*.62+(1.-h)*.34*near+.12);float la=max(yl,wl)*mix(.20,1.,wear)*(1.-.75*ck)*(1.-seal*.6)*pave;
 float fd=s-uFin;if(fd>0.&&fd<1.6&&au<${RHW.toFixed(2)}-.24){float k=mod(floor(u/.4)+floor(fd/.4),2.);ln=mix(vec3(.80),vec3(.03),k);la=.9*mix(.5,1.,wear);}
 ln*=.80+.30*mid;ln*=mix(1.,.72+cav*.55,near);a=mix(a,ln,la);rough=mix(rough,.50,la);bump*=1.-.45*la;
 // the raised markers local roads are studded with: white and yellow buttons, two-faced reflectors, and a blue one where a hydrant stands
 vec3 stud=vec3(0.);float studK=0.,studR=0.;if(pave>.5&&uStyle<2.5&&au<.6&&uSnow<.5){float n=floor(s/5.2),z=s-(n+.5)*5.2,ref=step(1.5,mod(n,3.));float blue=step(mod(n,31.),.5);vec2 o=blue>.5?vec2(u-.42,z):uStyle<.5?vec2(u,z):vec2(u,z+.2);float sq=max(abs(o.x),abs(o.y)*1.05),ro=length(o),d=mix(ro-.046,sq-mix(.042,.056,blue),max(ref,blue)),pw=fwidth(ro)+.002;
  studK=smoothstep(pw,-pw*.5,d)*smoothstep(70.,35.,dist);studR=max(ref,blue)*studK;vec3 col=blue>.5?vec3(.02,.12,.75):ref>.5?vec3(.95,.52,.03):vec3(.78,.76,.68);vec2 sd=normalize(vec2(dot(uSun,T),dot(uSun,B))+1e-4);float slope=clamp(dot(o,sd)/.055,-1.,1.)*smoothstep(26.,12.,dist);stud=col*(.75+.45*slope);a*=1.-.55*smoothstep(26.,12.,dist)*smoothstep(.045,.0,max(d,length(o+sd*.045)-.05))*(1.-studK);a=mix(a,stud,studK);rough=mix(rough,.35,studK);bump*=1.-studK;}
 // the edge: asphalt crumbles into gravel and blown sand, and small green things come through
 float ed=au+.30*(dust-.5)+.10*(mid-.5),crumb=smoothstep(3.98,4.16,ed),sand=smoothstep(3.35,4.05,ed+.35*(dust-.5))*.55;vec4 cv=coverT(sign(u)*max(au,mix(4.9,0.,uLoose)),s);float cw=dot(cv,vec4(1.));
 vec3 gr=texture2D(uStone,vR/.62+.2).rgb*2.;gr=pow(gr,vec3(1.8))*lin(uEarth)*mix(.8,1.25,mid);
 if(uDrain>.5){float c1=smoothstep(3.93,3.95,au);vec3 cn=vec3(.27,.265,.25)*(.75+.5*mid)*(.8+.4*st.g);float jt=smoothstep(.012+fwidth(s),.004,abs(fract(s/.6)-.5)*.6);cn*=1.-.55*jt;cn*=mix(1.,.55,smoothstep(3.97,3.94,au));a=mix(a,mix(a,gr,sand*.5),1.);a=mix(a,cn,c1);rough=mix(rough,.7,c1);bump*=1.-.6*c1;}
 else{a=mix(a,mix(a,gr,.6),sand);a=mix(a,gr,crumb);rough=mix(rough,.9,crumb);bump=mix(bump,1.3,crumb);float weed=smoothstep(.60,.70,nd.g+.25*smoothstep(3.8,4.35,au))*smoothstep(3.7,4.1,au)*(1.-smoothstep(.2,.6,cw));a=mix(a,lin(uMeadow)*(.5+mid),weed*.8);}
 // loose stones that the cars have swept to the side
#ifndef LITE
 if(dist<18.&&au>2.7&&uSnow<.5){vec2 p=vR*15.,i=floor(p),f=fract(p)-.5;float r=h21(i+3.3),many=smoothstep(2.7,4.2,au+.9*(na.g-.5))*mix(.34,.5,cw);if(r<many){vec2 c=(vec2(h21(i+7.1),h21(i+1.7))-.5)*.5,e=f-c;float R=.10+.20*h21(i+5.5),k=r*61.;e=mat2(cos(k),sin(k),-sin(k),cos(k))*e;vec2 sd=normalize(vec2(dot(uSun,T),dot(uSun,B))+1e-4),es=f-c+sd*R*.7;float d=length(e*vec2(1.,1.35))+.05*sin(atan(e.y,e.x)*5.+k),fd2=smoothstep(18.,9.,dist);
  a*=1.-.5*smoothstep(R*1.15,R*.5,length(es))*fd2;float on=smoothstep(R+.05,R-.05,d)*fd2;vec3 pc=mix(lin(uEarth)*2.1,cover(cv,vec2(k,r*9.),0.).rgb*1.15,step(.25,cw)*.8)*(.6+.8*h21(i+9.9));a=mix(a,pc*(.8+.9*dot(f-c,sd)/R*.6),on);rough=mix(rough,.8,on);bump*=1.-on;}}
#endif
 // sand, red dirt or cinder that lies on it: in tongues from the edge, thinner where wheels have gone, and a film of dust far beyond them
 float lo=0.;if(cw>.01){vec4 cc=cover(cv,vR,smoothstep(.40,.60,vb(vR*vec2(.31,.23)+9.)));float rg=.30*(cc.a-.6)+.34*(dust-.5)+.16*(fbm(vR*vec2(3.1,1.7))-.5);
  lo=mix(loose(u,s,cv,rg*step(.1,uDrift)),smoothstep(.15,.6,cw+(mid-.5)*.4),uLoose);lo*=mix(1.-.42*track*smoothstep(3.6,3.0,au)*smoothstep(.25,.7,h+.3*(mid-.5)),1.,uLoose);
  float film_=dot(cv,vec4(.16,.30,.14,.03))*uDrift*(.35+1.1*big)*(.45+.75*smoothstep(.55,.2,h)+.45*track*cv.y);film_*=smoothstep(.0,3.6,au+1.2*mid);vec3 cl=cc.rgb;
  if(uLoose>.5){float mid2=smoothstep(.55,.2,au+.4*(mid-.5)),tr=track*(.6+.5*na.g);cl*=mix(.86+.32*big,.74,tr*.55);cl*=1.+.12*mid2;rough=mix(.95,.8,tr);bump=.5-.3*tr;}else{rough=mix(rough,.95,max(lo,film_));bump*=1.-.9*lo;}
  a=mix(a,cl,max(lo,min(film_,.5)));
  // and what the wind chases across just now
  if(cv.x>.05&&uLoose<.5){float g=smoothstep(.50,.80,vb(vec2(u*.55+uTime*3.1+.6*sin(s*.7),s*3.3))*.6+vb2(vec2(u*1.1+uTime*4.6,s*6.1))*.4)*smoothstep(.42,.62,fb2(vec2(u*.10+uTime*.55,s*.12)))*cv.x*uDrift;a=mix(a,cc.rgb,g*.42);}}
 // snow: thick outside the line, trodden to a thin grey crust between the wheel tracks
 float sn=0.;if(uSnow>.01){float drift=texture2D(uNoise,vec2(s*.31,u*.9)*.0625).r;sn=uSnow*max(smoothstep(3.72,4.02,au+.9*(drift-.5)+.25*(dust-.5)),.82*smoothstep(.50,.72,big*.55+drift*.55+.10*(1.-track)-.20*track-.10*la)*smoothstep(.15,.6,mid+.2*h));sn*=1.-.92*smoothstep(.17,.11,abs(au-3.74));a=mix(a,SNOW*mix(.62,1.,smoothstep(3.6,4.,au))*(.86+.24*dust),sn);rough=mix(rough,.85,sn);bump=mix(bump,.55,sn);}
 // rain: first the holes fill, then the road is dark and shines, then water stands on it
 float wh=wetHere(vW.xz),zn=clamp((wh-uWet)/.28,0.,1.);   // zn: 1 in a stretch that is meant to shine
 float n0=wetBase(vW.xz)-(1.-wh),low=n0+(.52-h)*mix(.030,.075,zn)*near+zn*.05*(nb.b-.5)-.02*crumb-.5*sn-.4*lo*(1.-zn);
 float w=smoothstep(-.002,.026,low),damp=smoothstep(mix(-.055,-.13,zn),-.004,n0+.05*(mid-.5)+(.5-h)*.05*near);damp*=1.-sn;a*=mix(1.,mix(.50,.62,lo),damp);a=mix(a,dot(a,vec3(.3,.6,.1))*vec3(1.10,1.,.84),damp*lo*.65);   // damp sand and earth go brown, not bright
 rough=mix(rough,.40,damp*.85*(1.-lo));
 // light
 vec3 n=normalize(N+(T*g.x+B*g.y)*bump*near*.85);float sh=dapple(vW+N*.02)*cloudy(vW,dist),up=max(dot(n,uSun),0.);
 float ao=mix(1.,.62+.5*cav,near)*(1.-.35*smoothstep(3.7,4.3,au));vec3 x=lit(a,n,sh,ao);
 float nv=max(dot(n,v),0.),fr=pow(1.-max(dot(N,v),0.),5.);float rs=clamp(rough+.02*dist*(1.-damp),.12,.95);x+=min(uKey*spark(n,v,rs),vec3(1.5,1.35,1.1))*sh*mix(.22,.6,damp)*(1.-.7*crumb)*(1.-.85*lo);x+=stud*studR*(.25+1.6*pow(max(dot(-v,normalize(vec3(uSun.x,0.,uSun.z))),0.),8.));x+=dome(vec3(0.,1.,0.))*fr*mix(.10,.0,damp);
 vec3 gw=roll(vW);x+=(a*1.6+.035)*gw;
 vec3 dry=film(x);
 // the wet road throws the picture above it back, drawn out downwards; standing water throws it back whole, only broken by ripples
 vec2 uv=gl_FragCoord.xy/uRes;float calm=smoothstep(.5,40.,dist),F=mix(.02+.98*pow(1.-max(dot(v,N),0.),5.),pow(1.-max(dot(v,N),0.),3.3),zn);   // water: a mirror only for a flat look at it, dark and clear at her feet
 if(damp>.01&&w<.99){vec2 j=g*vec2(.020,.012)*near;float k=.034+.045*rough;vec3 m=vec3(0.);const int N=SMEAR;for(int i=0;i<N;i++){float e=(float(i)-float(N)*.3)*4./float(N);m+=texture2D(uMir,uv+j+vec2(sin(e*7.)*.004,e*k*1.25)).rgb;}m/=float(N);float cw2=mix(1.,smoothstep(.75,.25,h),near*.55);dry=mix(dry,m,damp*F*.42*mix(.5,1.,smoothstep(.60,.36,rough))*cw2*(1.-.6*la)*(1.-lo));}
 vec2 rp=vec2(vb(vec2(u*1.6+uTime*.35,s*.55-uTime*.5)),vb(vec2(u*1.3-uTime*.3,s*.42+uTime*.4)))-.5;rp+=.4*(vec2(vb(vW.xz*3.4+uTime*.9),vb(vW.zx*3.1-uTime*.8))-.5);rp*=.24;
 vec2 rd=vW.xz-uRide.xy;float rr=length(rd);float ring=sin(rr*15.-uTime*17.)*exp(-rr*1.45)*uRide.z;rp+=ring*.75*rd/max(rr,.1);
 vec3 nw=normalize(N+vec3(rp.x,0.,rp.y)*.35);rp*=vec2(.010,.021)*mix(1.6,.35,calm);
 rp+=g*vec2(.0035,.0055)*near;vec3 m=texture2D(uMir,uv+rp).rgb;if(zn>.05){vec2 sm=vec2(.0012,.0045)*mix(1.,.45,calm);m=mix(m,(m+texture2D(uMir,uv+rp+sm).rgb+texture2D(uMir,uv+rp-sm).rgb+texture2D(uMir,uv+rp+sm*vec2(-1.6,2.1)).rgb)*.25,zn);}   // moving water: never quite a mirror
 vec3 bed=film(lit(a*vec3(.60,.66,.70)+lin(uWater)*.035,N,sh,1.)+min(uKey*spark(nw,v,.16),vec3(1.4))*sh*.45);
 vec3 wat=mix(bed,m*vec3(.95,.975,1.02),clamp(mix(uFilm*mix(.22,.72,zn),.90,F)*(1.-.35*la*(1.-F)),0.,mix(.90,.76,zn)));
 // where a puddle ends its skin bends up and catches the light
 float rim=smoothstep(.0,.35,w)*smoothstep(1.,.45,w)*near;wat=mix(wat,m*1.06+.02,rim*(.06+.26*F));
 vec3 o=mix(dry,wat+(1.-wat)*(1.-exp(-gw*.22)),w);
 {vec3 rf=reflect(-v,N);float k=pow(max(dot(normalize(rf.xz),normalize(uSun.xz)),0.),26.)*(.25+.75*F)*smoothstep(3.,40.,dist)*sh;o=mix(o,uGl.rgb,k*uGl.a*mix(.55,1.,damp));}
 gl_FragColor=vec4(haze(o,vW),1.);}`;

const LAND_F = COMMON_F + LIT + CLOUDY + ROLL + /* glsl */`
varying vec2 vR;varying vec3 vW,vN;`+COVER+`uniform sampler2D uStone,uMoss,uCliff;uniform vec3 uG[4],uEarth,uRock;uniform float uFlower,uPetal,uDrain;
void main(){clipAt(vW);float u=vR.x,s=vR.y,e=abs(u)-${(RHW + .45).toFixed(2)};vec3 N=normalize(vN),v=cameraPosition-vW;float dist=length(v);v/=dist;float near=smoothstep(40.,5.,dist);
 vec4 na=texture2D(uNoise,vW.xz*.00375),nb=texture2D(uNoise,vW.xz*.034),nc=texture2D(uNoise,vW.zx*vec2(.79,.68));float big=na.r,mid=nb.r,fine=nc.r;
 // meadow: its body, lighter and drier in patches, with the lie of the grass drawn into it
 float lay_=vb(vec2(s*1.1+u*.7,u*4.2+vW.y*3.)),e1=.10;
#define TUFT(p) (fb2((p)*2.1)*.62+vb2((p)*7.3+9.)*.38)
 float hq=TUFT(vW.xz);vec2 slope=vec2(TUFT(vW.xz+vec2(e1,0.))-hq,TUFT(vW.xz+vec2(0.,e1))-hq)/e1*smoothstep(170.,30.,dist);
 float tip=smoothstep(.30,.72,hq+.22*(fine-.5)*near);vec3 g=mix(lin(uG[0]),lin(uG[1]),smoothstep(-.12,.48,tip));g=mix(g,lin(uG[2]),smoothstep(.35,1.05,tip+.55*(big-.5)+.35*(mid-.5)));g=mix(g,lin(uG[3]),smoothstep(.56,.80,mix(na.g,nb.g,.35))*(.12+.40*tip));g*=.82+.36*lay_;g*=mix(.70,1.,smoothstep(4.,42.,dist));
 float deep=mix(1.,mix(.66,1.,tip),smoothstep(190.,60.,dist));
 // boulders and bare rock look out where it is steep
 vec4 ms=texture2D(uMoss,vW.xz/17.+.03*mid),m2=texture2D(uMoss,vW.zx/6.3+.2);float steep=1.-N.y,rk=smoothstep(.50,.62,mix(na.b,nb.g,.45)+steep*.9+(ms.a-.35)*.35-.10)*smoothstep(2.2,4.5,e+mid);
 vec3 rock=pow(mix(ms.rgb,m2.rgb,.4),vec3(1.7))*vec3(.98,1.,1.06)*.92;
 float hx=ms.a-texture2D(uMoss,(vW.xz+uSun.xz*.5)/17.+.03*mid).a;
 // the verge: gravel and trodden earth, where the grass comes back in tongues
 vec3 gr=texture2D(uStone,vR/.8).rgb*2.,ea=lin(uEarth)*pow(gr,vec3(1.7))*(.65+.7*mid);float edge=e+(mid-.5)*1.5+(fine-.5)*.35,cut=smoothstep(.10,.34,edge);
 vec3 a=mix(g,rock,rk*.92);a=mix(ea,a,cut);float o=mix(1.,deep,cut*(1.-rk));
 if(uDrain>.5){float k=smoothstep(.33,.31,e);vec3 cn=vec3(.27,.265,.25)*(.7+.6*mid)*(.8+.2*gr.g);float jt=smoothstep(.012+fwidth(s),.004,abs(fract(s/.6)-.5)*.6),slot=smoothstep(.02,.0,abs(e-.12)-.05)*smoothstep(.02,.0,abs(fract(s/.6)-.5)*.6-.22+.6*.0)*step(.5,fract(s/1.2));cn*=1.-.55*jt;cn=mix(cn,vec3(.015),slot*.9);a=mix(a,cn,k);o=mix(o,1.,k);}
 // where it is no meadow: sand, red dirt, cinder, lava. grass keeps its hold in tufts along the border
 float cw=0.;vec4 cv=coverT(u,s);{float t=dot(cv,vec4(1.));if(t>.01){vec4 cc=cover(cv,vR,smoothstep(.40,.60,vb(vR*vec2(.31,.23)+9.)));float far=smoothstep(22.,120.,dist),q=(mid-.5)*.6+(fine-.5)*.42+(tip-.5)*.22*near;cw=smoothstep(.40,.60,t+q*(1.-t)*1.3+q*.15);vec3 cl=cc.rgb*mix(1.,.80+.42*big,.7)*(.88+.24*mid);cl=mix(cl,cl*mix(vec3(.72,.66,.72),vec3(1.32,1.10,.78),smoothstep(.36,.64,nb.g*.6+na.b*.4)),cv.z*.75);
  cl=mix(cl,rock*.75,rk*.6*cv.y);a=mix(a,cl,cw);o=mix(o,mix(1.,.45+.75*cc.a,near*.6),cw);rk*=1.-cw;g*=1.-cw;}}
 float sn=0.;if(uSnow>.01){sn=uSnow*smoothstep(-.05,.10,edge+.12)*(1.-smoothstep(.34,.60,steep+.35*(ms.a-.5)+.2*(mid-.5))*.9);a=mix(a,SNOW*(.93+.10*mid),sn);o=mix(o,1.,sn);g*=1.-sn;rk*=1.-sn;}
 vec3 n=normalize(N-vec3(slope.x,0.,slope.y)*mix(.62,.16,sn)*cut*(1.-rk)*(1.-cw)+vec3(nb.r-.5,0.,nb.g-.5)*.5-(rk*hx*2.)*vec3(uSun.x,0.,uSun.z));
 float sh=dapple(vW+N*.05)*cloudy(vW,dist);vec3 x=lit(a,n,sh,o);
 // looking against the sun the whole meadow glows a little
 x+=g*uKey*sh*cut*(1.-rk)*pow(max(dot(-v,uSun),0.),3.)*.35;
 if(sn>.01){float gl=step(.988,h21(floor(vW.xz*130.)))*smoothstep(16.,3.,dist);x+=uKey*sh*sn*gl*1.6;}x+=(a*1.4+.03)*roll(vW);
 vec3 c=film(x);
 c=mix(c,film(lit(vec3(.85,.62,.10),n,sh,1.)),flecks(vW.xz*5.,.5)*smoothstep(.55,.66,na.a)*uFlower*cut*(1.-cw)*smoothstep(75.,24.,dist)*.8);
 c=mix(c,film(lit(vec3(.80,.50,.58),n,sh,1.)),max(flecks(vW.xz*4.6,.42),flecks(vW.zx*7.1+3.,.26))*uPetal*(1.-cw)*smoothstep(.42,.56,nb.g)*smoothstep(60.,14.,dist)*.85);
 gl_FragColor=vec4(haze(c,vW),1.);}`;

const V3 = h => ({ value: hex(h) }), tex = t => ({ value: t.texture });
export const roadMat = (C, L, mirror, res, fin, lite) => { const G = C.ground; return mat({ defines: lite ? { LITE: 1, SMEAR: 2 } : { SMEAR: 4 }, vertexShader: ROAD_V, fragmentShader: ROAD_F, uniforms: { ...coverUni(C), uStyle: { value: ['double', 'dash', 'pass', 'edge', 'none'].indexOf(G.lines || 'double') }, uMir: mirror, uRes: res, uStone: tex(L.stone), uGrain: tex(L.grain), uTar: V3(G.tar), uEarth: V3(G.earth), uMeadow: V3(G.grass[1]), uWater: V3(C.water), uLine: V3(C.line), uRide: { value: new THREE.Vector4() }, uFin: { value: fin }, uDrain: { value: G.drain }, uFilm: { value: G.film }, uGl: { value: (c => new THREE.Vector4(c.r, c.g, c.b, .46 * C.glow[1]))(hex('#ffb796')) } } }); };
export const landMat = (C, L, lite = stage.lite) => { const G = C.ground; return mat({ defines: lite ? { LITE: 1 } : {}, vertexShader: ROAD_V, fragmentShader: LAND_F, uniforms: { ...coverUni(C), uStone: tex(L.stone), uMoss: tex(L.moss), uCliff: tex(L.cliff), uG: { value: G.grass.map(hex) }, uEarth: V3(G.earth), uRock: V3(G.stone), uFlower: { value: C.props.flowers }, uPetal: { value: C.props.sakura }, uDrain: { value: G.drain } } }); };
