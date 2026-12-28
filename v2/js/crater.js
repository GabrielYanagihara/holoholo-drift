// The summit crater of Haleakalā: its cones and slopes as real land out to the horizon, the packed cinder trail, lava, drifting cloud, nēnē, and rocks as the only thing in the way.
import { THREE, U, COMMON_F, WETNESS, mat, at, hex, rng, clamp, mix, sst, sin, cos, abs, sign, min, max, floor, hypot, PI } from './common.js';
import { Path, Endless, START, GATE, hard } from './path.js';
import { World } from './world.js';
import { Game } from './game.js';
import { Things } from './traffic.js';
import { Kit, M } from './kit.js';
import { LIT, caster } from './light.js';
import { CLOUDY } from './ground.js';
import { ROLL } from './wheels.js';
import { ridge, sign as board, boulder, stand } from './kit-road.js';
import { stage } from './stage.js';
import { pictures, picture, beam } from './rails.js';
export const prepare = () => pictures('nene');

// ---------- the land as a whole, measured in metres that never change, even on a road without an end (there the lists of the path begin at x, z = 0)
const COLOURS = ['#8f3f2c', '#a5583a', '#a98055', '#5f4d58', '#38323a', '#7a3529', '#7d6257'].map(h => { const c = hex(h); return [c.r ** 2.2, c.g ** 2.2, c.b ** 2.2]; }), CELL = 300;
class Field {
  constructor(P) { this.P = P; this.cones = new Map(); this.seed = P.seed_ ?? (P.endless ? P.seed : P.course.seed); this.q = {}; }
  // where the trail crosses the line z, whether it is known that far or not
  cross(z, q = this.q) { const P = this.P, Z = P.z; let a = 0, b = P.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (Z[m] > z) a = m; else b = m; } const t = clamp((z - Z[a]) / ((Z[b] - Z[a]) || 1)), i = a; q.i = i; q.x = mix(P.x[i], P.x[b], t); q.y = mix(P.y[i], P.y[b], t); q.h = P.h[i]; return q; }
  get front() { const P = this.P; return P.z[P.n - 1]; }
  // how far from the trail, and how high the trail is there
  near(x, z, i0, q, w = 260) { const P = this.P; let best = 1e9, y = 0; const try_ = i => { if (i < 0 || i >= P.n) return; const d = (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2; if (d < best) { best = d; y = P.y[i]; q.i = i; } }; for (let i = i0 - w; i <= i0 + w; i += 10) try_(clamp(i, 0, P.n - 1)); const c = q.i; for (let i = c - 9; i < c + 10; i += 2) try_(i); q.d = Math.sqrt(best); q.y = y; return q; }
  // the puʻu of one stretch: { x, z, r, h, c: colour, rim, loose }. its foot is 1.25 r from its middle and must end before the trail, or its flank hangs over the road.
  // loose: on an endless road it was thought up before the trail beside it was known, so height() lets it sink towards the trail
  puu(j) {
    if (this.cones.has(j)) return this.cones.get(j); const r = rng(this.seed * 13 + j * 7919 + 3), L = [], q = {}, n = {}, z0 = -j * CELL; for (let k = 0; k < 4; k++) { const side = k % 2 ? 1 : -1, far = k > 1, z = z0 - r() * CELL * .8, R0 = far ? 150 + 170 * r() : 70 + 95 * r(), e = side * (far ? 330 + 420 * r() : R0 + 32 + 75 * r()), c = r() * 6 | 0, w = r(), skip = r() < (far ? .15 : .25); this.cross(z, q); const x = q.x + e / max(.5, cos(q.h)); if (skip || j < 0 && !far) continue; this.near(x, z, q.i, n, 700); const R = min(R0, n.d - 28, n.d / 1.25); if (R < 38) continue; L.push({ x, z, loose: this.P.endless && z - this.front < n.d, r: R, h: R * (.40 + .16 * w), c, rim: .16 + .12 * w, lip: r() * 6.28 }); }
    this.cones.set(j, L); return L;
  }
  around(z) { const j = floor(-z / CELL); if (this.jz !== j) { this.jz = j; this.list = [j - 1, j, j + 1, j + 2, j - 2].flatMap(k => this.puu(k)); } return this.list; }
  height(x, z) {
    const q = this.cross(z, this.q), e = x - q.x; let y = q.y + 95 * sst(90, 760, -e) - 42 * sst(70, 460, e) + 30 * sst(600, 1100, e), d = abs(e); if (d < 330) { const n = this.near(x, z, q.i, this.n_ ||= {}); d = n.d; y = mix(n.y, y, sst(14, 120, d)); }
    const k = sst(12, 110, d); y += k * (4.5 * sin(x * .011 + 1) * sin(z * .013 + 2) + 2.4 * sin(x * .029 + z * .021) + 1.1 * sin(x * .061 - z * .047 + 1.4)); this.d = d;
    for (const c of this.around(z)) { const dx = x - c.x, dz = z - c.z, l = hypot(dx, dz); if (l > c.r * 1.25) continue; const a = Math.atan2(dz, dx), rim = c.rim * (1 + .14 * sin(a * 2 + c.lip)), t = l / c.r, f = t < rim ? mix(.70, 1, (t / rim) ** 1.6) : Math.pow(clamp(1 - (t - rim) / (1.25 - rim)), 1.28); y += (c.h * f * (1 - .07 * sst(rim * .8, rim, t) * (1 + sin(a - c.lip))) + (t > rim ? .8 * sin(a * 17 + c.lip) * sst(rim, .5, t) * sst(1.2, .8, t) : 0)) * (c.loose ? sst(40, 150, d) : 1); }
    return y;
  }
  // its colour in real light, and in o[3] how much of it is black lava
  tint(x, z, o) {
    const a = .5 + .5 * sin(x * .0061 + 1.3 * sin(z * .0043 + 1) + this.seed), b = .5 + .5 * sin(z * .0052 - x * .0033 + 1.7 * sin(x * .0047 + 2)), c = .5 + .5 * sin(x * .021 + z * .017 + 1.5 * sin(z * .009)); const W = [.9 * (1 - a) * (1 - b) + .22, .75 * a * (1 - b), .62 * a * b * c, .8 * (1 - a) * b, .55 * b * (1 - c), .3, .25 * c]; let t = 0; o[0] = o[1] = o[2] = 0;
    for (let i = 0; i < 7; i++) { const w = W[i] ** 1.7; t += w; for (let k = 0; k < 3; k++) o[k] += COLOURS[i][k] * w; } for (let k = 0; k < 3; k++) o[k] /= t; o[3] = sst(.70, .84, .5 + .5 * sin(x * .0137 - z * .0081 + 2.2 * sin(z * .0067 + x * .004) + 3)) * (1 - .8 * a);
    for (const q of this.around(z)) { const l = hypot(x - q.x, z - q.z) / q.r, w = sst(1.22, .82, l); if (w <= 0) continue; const C = COLOURS[q.c], D = COLOURS[(q.c + 2) % 6], an = Math.atan2(z - q.z, x - q.x), m = .55 * sst(.2, .9, sin(an * 3 + q.lip) * .5 + .5) * sst(.2, .7, l), r = l < q.rim * 1.25 ? .72 : 1; for (let k = 0; k < 3; k++) o[k] = mix(o[k], mix(C[k], D[k], m) * r * 1.12, w); o[3] *= 1 - w; } return o;
  }
}
const field = P => { if (P.field_?.key !== (P.endless ? P.seed : 1)) { P.field_ = new Field(P); P.field_.key = P.endless ? P.seed : 1; } return P.field_; };
export class CraterEndless extends Endless { grow(to, from) { super.grow(to + 420, from); } }
export { Path as CraterPath };
// ---------- what is set up at certain places: { tubes: [[from, to]], arches: [s], cabin: s }
export const sites = P => P.endless ? null : P.course.sites, tubes = (P, s) => { if (!P.endless) return P.course.sites.tubes; const n = max(0, floor((s - 200) / GATE)); return [[n * GATE + 470, n * GATE + 520]]; }, arches = (P, s) => { if (!P.endless) return P.course.sites.arches; return [max(0, floor((s - 400) / GATE)) * GATE + 790]; };
const o1 = {};
export function rise(s, u, P) {
  const a = abs(u); if (a < 4.35) return -.012 * a; const F = field(P), p = P.at(s, o1), x = p.x + P.ox + cos(p.h) * u, z = p.z + P.oz + sin(p.h) * u, e = a - 4.35, w = sst(9, 60, a), side = sign(u), ph = P.ph;
  let y = -.05 + sst(0, 1.6, e) * (.16 + .14 * sin(s * .19 + ph[0] + side)) + sst(1.5, 9, e) * (.35 * side * -1 + .75 * sin(s * .037 + ph[1] + side * 2)) + sst(.6, 3, e) * (.10 * sin(s * .9 + u * .7) * sin(u * 1.3 - s * .3) + .22 * sin(s * .23 + u * .4)); if (w > 0) y = mix(y, F.height(x, z) - p.y - P.oy, w);
  for (const [A, B] of tubes(P, s)) if (s > A - 40 && s < B + 40) y += ridge(s, u, A, B, 11) * (1 - sst(26, 56, a)); return y;
}
// ---------- one paint for all of the ground: trail, slopes, cones
const V = 'attribute vec2 aR;attribute vec4 aC;attribute float aLow;varying vec2 vR;varying vec4 vC;varying vec3 vW,vN;void main(){vR=aR;vC=aC;vN=normal;vec4 w=modelMatrix*vec4(position,1.);w.y-=aLow*(1.-smoothstep(425.,520.,distance(w.xyz,cameraPosition)));vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);}';
const F = COMMON_F + WETNESS + LIT + CLOUDY + ROLL + /* glsl */`
varying vec2 vR;varying vec4 vC;varying vec3 vW,vN;uniform sampler2D uCovT[4],uStone,uMir;uniform vec2 uRes;uniform vec4 uRide;uniform float uFin,uAway;uniform vec4 uTube;
void main(){clipAt(vW);if(uClip.w<9e5&&abs(vR.x)<4.7&&uAway<.5&&distance(vW,cameraPosition)<400.)discard;   /* the trail does not mirror itself */ vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;if(uAway>.5&&dist<430.)discard;vec3 N=normalize(vN);if(N.y<0.)N=-N;float u=vR.x,s=vR.y,au=abs(u),near=smoothstep(46.,6.,dist);
 vec4 na=texture2D(uNoise,vW.xz*.0041),nb=texture2D(uNoise,vW.xz*.021),nc=texture2D(uNoise,vW.xz*.17);
 // cinders: the photograph at two sizes, turned, and only its light and dark: the colour comes from the land
 vec2 p=vW.xz,p2=mat2(.57,.82,-.82,.57)*p;vec3 ca=texture2D(uCovT[2],p/1.7).rgb,cb=texture2D(uCovT[2],p2/5.3+.3).rgb,cc=texture2D(uCovT[2],p2/.62).rgb;float ha=dot(ca,vec3(.33)),hb=dot(cb,vec3(.33)),hc=dot(cc,vec3(.33));
 vec3 g=mix(vec3(1.),mix(ca,cb,.45)/vec3(.40,.20,.16),mix(.30,.85,near));g=mix(vec3(dot(g,vec3(.33))),g,.40);
 // long sweeps down the slope, as if drawn with a broad brush
 vec2 dn=normalize(N.xz+vec2(1e-3,2e-3)),cr=vec2(-dn.y,dn.x);float st=smoothstep(.06,.34,1.-N.y),sw=fb(vec2(dot(p,cr)*.16,dot(p,dn)*.013)+na.r*2.),sw2=vb(vec2(dot(p,cr)*.62,dot(p,dn)*.03));
 vec3 a=vC.rgb*(.62+.76*mix(nb.r,sw,st*.8));a*=mix(1.,.80+.40*sw2,st);a=mix(a,a*vec3(1.18,1.0,.80),smoothstep(.50,.68,nb.g)*.5);a=mix(a,a*vec3(.62,.60,.78),smoothstep(.54,.70,na.b)*.55);a*=pow(g,vec3(1.25));
 // black lava, rough and full of holes
 vec3 lv=texture2D(uCovT[3],p/3.3).rgb;float lw=smoothstep(.42,.58,vC.a+.5*(nb.b-.5)+.35*(dot(lv,vec3(.33))-.27)*near)*smoothstep(5.2,8.5,au);a=mix(a,pow(lv,vec3(1.9))*vec3(.62,.54,.56),lw);
 // the trail: trodden hard, paler, two smooth lines where most feet and wheels go
 float ed=au+.9*(nb.g-.5)+.35*(nc.r-.5),tr=smoothstep(4.25,3.45,ed);float rut=smoothstep(.75,.15,abs(au-1.35+.5*(na.r-.5)));vec3 gr=texture2D(uStone,vR/1.25).rgb*2.;
 vec3 pk=mix(vC.rgb,vec3(.33,.165,.105),.62)*(.80+.42*nb.r)*mix(vec3(1.),pow(gr,vec3(1.15)),.55*near+.2);pk*=1.+.20*rut;pk=mix(pk,pk*vec3(.80,.74,.78),smoothstep(.5,.7,nc.g)*.5);a=mix(a,pk,tr);
 a*=1.+.30*smoothstep(.45,0.,abs(ed-4.2))*(nc.b-.35);
 float fd=s-uFin;if(fd>0.&&fd<.5&&au<3.7)a=mix(a,vec3(.72,.68,.60),.75*smoothstep(.25,.55,nc.r+.3*gr.r));
 // after a passing cloud rain stands on the trodden trail, and the cinder round it is dark
 float n0=wetBase(vW.xz)-(1.-wetHere(vW.xz))+(nb.r-.5)*.02,wtr=uAway>.5?0.:smoothstep(-.002,.026,n0)*smoothstep(4.3,3.6,ed),damp=smoothstep(-.09,-.004,n0)*smoothstep(6.5,4.2,ed);a*=1.-.45*damp;
 float hx=mix(ha,hc,.4);vec3 T=vec3(dFdx(vW)),B=vec3(dFdy(vW));float k=near*mix(1.5,.6,tr);vec2 gd=vec2(dot(texture2D(uCovT[2],(p+vec2(.03,0.))/1.7).rgb,vec3(.33))-ha,dot(texture2D(uCovT[2],(p+vec2(0.,.03))/1.7).rgb,vec3(.33))-ha)*3.2;
 vec3 n=normalize(N-vec3(gd.x,0.,gd.y)*k+vec3(nb.r-.5,0.,nb.g-.5)*.45*(1.-.6*tr)+vec3(cr.x,0.,cr.y)*(sw2-.5)*.35*st);
 float dark=1.;for(int i=0;i<2;i++){vec2 t=i==0?uTube.xy:uTube.zw;float q=min(s-t.x,t.y-s);if(q>0.&&au<8.)dark=min(dark,.62+.38*exp(-q/7.));}
 float sh=dapple(vW+N*.05)*cloudy(vW,dist*.6),ao=mix(1.,.55+.9*ha,near*.7)*mix(1.,.6+.8*hb,lw);vec3 x=lit(a,n,sh,ao)*dark;x+=uKey*spark(n,v,.55)*sh*.10*near;x+=(a*1.4+.03)*roll(vW);
 vec3 o=film(x);if(wtr>.01){float f=pow(1.-max(dot(v,N),0.),3.3),calm=smoothstep(.5,40.,dist);vec2 rp=vec2(vb(vec2(u*1.6+uTime*.35,s*.55-uTime*.5)),vb(vec2(u*1.3-uTime*.3,s*.42+uTime*.4)))-.5;rp*=.22;vec2 rd=vW.xz-uRide.xy;float rr=length(rd);rp+=sin(rr*15.-uTime*17.)*exp(-rr*1.45)*uRide.z*.75*rd/max(rr,.1);vec3 m=texture2D(uMir,gl_FragCoord.xy/uRes+rp*vec2(.010,.021)*mix(1.6,.35,calm)).rgb;o=mix(o,mix(film(x*.55),m*vec3(.97,.98,1.02),clamp(mix(.22,.90,f),0.,.76)),wtr);}
 gl_FragColor=vec4(haze(o,vW),1.);}`;
// a net of ground. pt(r, c, q) fills q: x, y, z as the world has them now, X, Z in lasting metres, u, s, low
const DX = .6;
function net(P, rows, n, pt, hgt) {
  const N3 = rows * n, X = new Float32Array(N3 * 3), N = new Float32Array(N3 * 3), R = new Float32Array(N3 * 2), C = new Float32Array(N3 * 4), L = new Float32Array(N3), I = [], q = {}, F = field(P), t = [0, 0, 0, 0];
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) { const i = r * n + c; pt(r, c, q); X.set([q.x, q.y, q.z], i * 3); hgt(q, N, i * 3); R[i * 2] = q.u; R[i * 2 + 1] = q.s; F.tint(q.X, q.Z, t); C.set(t, i * 4); L[i] = q.low || 0; if (r && c) I.push(i - n - 1, i - n, i - 1, i - n, i, i - 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 2)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setAttribute('aLow', new THREE.BufferAttribute(L, 1)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
const UU = [4.35, 4.7, 5.2, 5.9, 6.8, 8, 9.5, 11.5, 14, 17, 21, 26, 32, 39, 47, 56, 70];
function ribbon(P, s0, s1, ds, cols, side, z = 0, up = 0) {
  const a = {}, b = {}, w = {}; return net(P, Math.round((s1 - s0) / ds) + 1, cols.length, (r, c, q) => { const s = s0 + r * ds; let u = cols[c]; if (side) u = side * min(u, max(P.reach(s, side), 4.8 + c * .05)); P.place(s, u, up, a); q.x = a.x; q.y = a.y; q.z = a.z; q.X = a.x + P.ox; q.Z = a.z + P.oz; q.u = u; q.s = s - z; q.S = s; },
    (q, N, i) => { const u = q.u, e = u < 0 ? -.35 : .35; P.place(q.S, u + e, up, b); P.place(q.S + .5, u, up, w); const ax = (b.x - q.x) / e, ay = (b.y - q.y) / e, az = (b.z - q.z) / e, cx = w.x - q.x, cy = w.y - q.y, cz = w.z - q.z; let x = ay * cz - az * cy, y = az * cx - ax * cz, zz = ax * cy - ay * cx; const l = hypot(x, y, zz) * (y < 0 ? -1 : 1) || 1; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = zz / l; });
}
const ROW = 320, STEP = 12.8, SLICE = 512;
export class Crater extends World {
  constructor(...a) {
    super(...a); this.dry = true; const P = this.path, land = this.landMat, own = away => { const m = mat({ vertexShader: V, fragmentShader: F, uniforms: { ...land.uniforms, uFin: this.roadMat.uniforms.uFin, uMir: this.roadMat.uniforms.uMir, uRes: this.roadMat.uniforms.uRes, uRide: this.roadMat.uniforms.uRide, uTube: { value: new THREE.Vector4(-9, -9, -9, -9) }, uAway: { value: away } } }); this.mats.push(m); return m; }; this.earth = own(0);
    // no moss grows up here
    for (const k of [this.kit, Kit.bold]) k.fragmentShader = k.fragmentShader.replace(/b=mix\(b,lin\(vec3\(\.36,\.45,\.16\)\)[^;]*;/, '').replace('x+=uKey*spark(n,v,rough)*sh*(.4+shine*6.)', 'x+=uKey*spark(n,v,rough)*sh*(id==16?.05:.4+shine*6.)').replace(/b=mix\(b,b\*vec3\(\.7,1\.,\.5\)[^;]*;/, '');
    this.group.traverse(o => { if (o.material === this.roadMat || o.material === land) o.material = this.earth; }); this.far = new Map(); this.mist(); if (!P.endless) { for (let j = -2; -j * ROW > field(P).front - 200; j++) for (let k = -2; k < 2; k++) this.tile(j, k); const g = ribbon(P, 0, P.finish + 60, 6, [-4.2, 0, 4.2], 0, 0, .35), m = own(1); this.group.add(new THREE.Mesh(g, m)); }
  }
  *piece(s0, r, z = 0) {
    const G = yield* super.piece(s0, r, z), P = this.path; for (const m of [...G.children]) if (m.material === this.roadMat || m.material === this.landMat) { G.remove(m); m.geometry.dispose(); } yield; const mt = this.earth || this.landMat;
    G.add(new THREE.Mesh(ribbon(P, s0, s0 + 100, 4, [-4.35, -3.4, -2.2, -1, 0, 1, 2.2, 3.4, 4.35], 0, z), mt)); yield; for (const side of [-1, 1]) { G.add(new THREE.Mesh(ribbon(P, s0, s0 + 100, 2, UU, side, z), mt)); yield; } for (const [A, B] of tubes(P, s0 + 50)) if (B > s0 && A < s0 + 100) this.roof(G, max(A, s0), min(B, s0 + 100), A, B, z, mt); return G;
  }
  // the hill over a lava tube
  roof(G, a, b, A, B, z, mt) { const P = this.path, cols = [-9.05, -7, -5, -3, -1, 1, 3, 5, 7, 9.05], w = {}, top = (s, u) => { const q = clamp(s, A + 1.99, B - 1.99), l = P.rise(q, -9.06), r = P.rise(q, 9.06), t = (u + 9) / 18; return max(7.6, mix(l, r, t) + .5 * sin(PI * clamp(t)) + .15 * sin(s * .7 + u)); }; const g = net(P, Math.ceil((b - a) / 2) + 1, cols.length, (r, c, q) => { const s = min(b, a + r * 2), u = cols[c]; P.at(s, w); q.x = w.x + cos(w.h) * u; q.y = w.y + top(s, u); q.z = w.z + sin(w.h) * u; q.X = q.x + P.ox; q.Z = q.z + P.oz; q.u = 12; q.s = s - z; }, (q, N, i) => { N[i + 1] = 1; }); g.computeVertexNormals(); const N = g.attributes.normal; if (N.getY(0) < 0) for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; G.add(new THREE.Mesh(g, mt), caster(g, this.plain));
    // and what keeps the sun out at the sides: the hill itself throws no shadow
    const K = new Kit(), S = HOLE.map(([x, y]) => [x * 1.13, y * 1.06]), k = Math.ceil((b - a) / 4); K.pull(S, k, i => { const p = P.place(mix(a, b, i / k), 0, 0, w); return at(p.x, p.y, p.z, 0, -p.h, 0); }, 4); const kg = K.geo(); G.add(caster(kg, this.plain)); }
  tile(j, k) {
    const P = this.path, F_ = field(P), c = F_.cross(-(j + .5) * ROW, {}), x0 = Math.round(c.x / STEP) * STEP + k * SLICE, n = SLICE / STEP + 1, m = ROW / STEP + 1, ox = P.ox, oy = P.oy, oz = P.oz; const g = net(P, m, n, (r, i, q) => { q.X = x0 + i * STEP; q.Z = -j * ROW - r * STEP; const y = F_.height(q.X, q.Z); q.x = q.X - ox; q.y = y - oy; q.z = q.Z - oz; q.u = 60; q.s = 0; q.low = 6 * sst(72, 52, F_.d); q.H = y; }, (q, N, i) => { const a = (F_.height(q.X + 4, q.Z) - q.H) / 4, b = (F_.height(q.X, q.Z + 4) - q.H) / 4, l = hypot(a, 1, b); N[i] = -a / l; N[i + 1] = 1 / l; N[i + 2] = -b / l; });
    const t = new THREE.Mesh(g, this.earth); this.far.set(j + ',' + k, t); t.userData.j = j; this.group.add(t);
  }
  // wisps of cloud that drift over the floor of the crater
  mist() {
    const N = this.N = this.lite ? 16 : 30, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); this.wisp = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.wisp2 = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); for (const b of [this.wisp, this.wisp2]) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', this.wisp); g.setAttribute('aK', this.wisp2); g.instanceCount = N;
    const m = mat({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aAt;attribute vec2 aK;varying vec2 vQ;varying vec3 vW;varying vec2 vK;void main(){vQ=position.xy*2.;vK=aK;vec3 e=cameraPosition-aAt.xyz;e.y=0.;e=normalize(e+vec3(1e-3,0.,0.));vec3 w=aAt.xyz+vec3(e.z,0.,-e.x)*position.x*aAt.w+vec3(0.,position.y*aAt.w*.34,0.);vW=w;gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.));}', fragmentShader: COMMON_F + LIT + CLOUDY + 'varying vec2 vQ,vK;varying vec3 vW;void main(){float r=length(vQ*vec2(1.,1.05)),d=distance(vW,cameraPosition);vec2 p=vQ*vec2(2.6,1.1)+vK.x*7.;float n=fb(p*1.4+vec2(uTime*.05,0.))*.6+fb(p*3.9-vec2(uTime*.03,uTime*.02))*.4;float a=smoothstep(.42,.86,n+.42*(1.-r)-.10)*smoothstep(1.,.55,r)*vK.y*smoothstep(7.,55.,d);if(a<.004)discard;vec3 c=mix(vec3(.66,.74,.90),vec3(1.,.995,.98),clamp(.45+.5*vQ.y+.7*(n-.5),0.,1.));gl_FragColor=vec4(mix(c,uHaze,.25*smoothstep(200.,900.,d)),a);}' });
    this.mats.push(m); this.fog = new THREE.Mesh(g, m); this.fog.frustumCulled = false; this.fog.renderOrder = 56; this.fog.userData.fine = 1; this.group.add(this.fog);
  }
  restart() { super.restart(); for (const t of this.far.values()) { this.group.remove(t); t.geometry.dispose(); } this.far.clear(); }
  shift(d) { super.shift(d); for (const t of this.far.values()) t.position.add(d); }
  update(s, view) {
    super.update(s, view); const P = this.path, F_ = field(P), z = (o, v) => o - v; if (stage.game?.()?.done) for (const c of this.chunks) if (c.s1 > s - 330 && c.s1 <= s - 58) c.G.visible = true;
    const zero = P.endless ? floor(max(0, floor(s / (4 * GATE))) * 4 * GATE / 5.2) * 5.2 : 0, T = tubes(P, s), T2 = P.endless ? tubes(P, s + 420) : T; this.earth.uniforms.uTube.value.set(z(T[0][0], zero), z(T[0][1], zero), z((T2[1] || T2[0])[0], zero), z((T2[1] || T2[0])[1], zero));
    if (P.endless) { const Z = P.at(s, {}).z + P.oz, j0 = floor(-Z / ROW) - 1; for (const [k, t] of this.far) if (t.userData.j < j0) { this.group.remove(t); t.geometry.dispose(); this.far.delete(k); } let n = this.far.size ? 1 : 99; for (let j = j0; n && j < j0 + 6 && -(j + 1) * ROW > F_.front + 260; j++) for (const k of [-1, 0, -2, 1]) if (n && !this.far.has(j + ',' + k)) { this.tile(j, k); n--; } }
    // every forty metres of trail has a wisp of its own
    const D = 42, i0 = floor((s - 60) / D), o = {}, t = U.uTime.value; for (let k = 0; k < this.N; k++) { const i = i0 + k, r = rng(i * 7717 + 9), a = r(), b = r(), c = r(), side = r() < .62 ? 1 : -1, across = c < .16, S = i * D + a * D, u = across ? 30 * sin(t * .05 + b * 9) : side * (48 + 210 * b * b) + 14 * sin(t * .04 + a * 9), size = across ? 46 : 60 + 90 * r(); if (S < 30 || S > P.finish + 200) { this.wisp2.setXY(k, 0, 0); continue; } P.at(S, o); const x = o.x + cos(o.h) * u, zz = o.z + sin(o.h) * u, y = abs(u) < 60 ? o.y : F_.height(x + P.ox, zz + P.oz) - P.oy; this.wisp.setXYZW(k, x, y + size * (.10 + .10 * a), zz, size); this.wisp2.setXY(k, a * 9, (across ? .34 : .62 + .3 * c) * sst(0, 40, S - s + 60)); } this.wisp.needsUpdate = this.wisp2.needsUpdate = true;
  }
}
// ---------- rocks, and nothing else
export class CraterGame extends Game {
  rocks(n) { this.cars = []; this.moa = []; this.things ||= Array.from({ length: n }, () => ({ kind: 'rock', w: .38, h: .42, look: 'lava' })); for (const t of this.things) Object.assign(t, { s: -1e6, u: 0, jump: 1, gone: 1, over: 0, hit: 0 }); }
  clear(s) { for (const [a, b] of tubes(this.path, s)) if (s > a - 12 && s < b + 8) return b + 9 - s; let k = 0; for (let a = -10; a < 26; a += 4) k = max(k, abs(this.path.curve(s + a))); if (k >= .0105) return 9; const g = (s + GATE / 2) % GATE - GATE / 2; return this.endless && s > 500 && abs(g) < 45 ? 46 - g : 0; }
  *spread(s, r, gap) { const t = this.things.find(t => t.s < 0); if (!t) return; const u = (r() < .5 ? -1 : 1) * r() * 2.5; Object.assign(t, { s, u, gone: 0, over: 0, hit: 0 }); yield ['rock', s, u]; if (r() < .35) { const q = this.things.find(t => t.s < 0), v = u + (u > 0 ? -1 : 1) * (1.0 + .4 * r()); if (q) { Object.assign(q, { s: s + r(), u: v, gone: 0, over: 0, hit: 0 }); yield ['rock', q.s, v]; } } }
  put(seed) { const r = rng(seed), P = this.path, L = []; this.rocks(60); for (let s = 145 + r() * 45; s < P.finish - 60;) { const w = this.clear(s); if (w) { s += w; continue; } L.push(...this.spread(s, r)); s += 58 + r() * 50; } return L; }
  open() { this.rocks(26); this.dice = rng(this.path.seed + 5); this.nextThing = 150 + this.dice() * 40; this.more = -1; this.ahead(); }
  ahead() { const s0 = this.b.s, P = this.path, r = this.dice; if (s0 < this.more) return; this.more = s0 + 8; P.grow(s0 + 1000, s0); for (const t of this.things) if (t.s > 0 && t.s < s0 - 60) { t.s = -1e6; t.gone = 1; } while (this.nextThing < s0 + 780) { const s = this.nextThing, w = this.clear(s), d = hard(s); if (w) { this.nextThing += w; continue; } for (const _ of this.spread(s, r)); this.nextThing += mix(88, 52, d) + r() * mix(60, 46, d); } }
}
// ---------- nēnē: they walk beside the trail and mind their own business
const FLOCK = 12;
export class CraterThings extends Things {
  constructor(g, P) {
    super(g, P); const b = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); q.translate(0, .5, 0); b.index = q.index; b.setAttribute('position', q.attributes.position); this.birds = new THREE.InstancedBufferAttribute(new Float32Array(FLOCK * 4), 4); this.birds.setUsage(THREE.DynamicDrawUsage); b.setAttribute('aAt', this.birds); b.instanceCount = 0; this.nene = b;
    // aAt.w: which picture (0 to 3), and 4 more if it faces the other way
    const vs = e => `attribute vec4 aAt;uniform vec3 uSun;varying vec2 vUv;varying vec3 vW;void main(){vec3 w=aAt.xyz,e=${e};e.y=0.;e=normalize(e+vec3(1e-4,0.,0.));float f=mod(aAt.w,4.),m=aAt.w>3.5?-1.:1.;w+=vec3(e.z,0.,-e.x)*position.x*.62*m+vec3(0.,position.y*.826-.075,0.);vUv=vec2((floor(f+.1)+position.x+.5)*.25,position.y);vW=w;gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.));}`, u = { uMap: { value: picture('nene') } };
    this.bird = [new THREE.Mesh(b, mat({ alphaToCoverage: true, uniforms: u, vertexShader: vs('cameraPosition-w'), fragmentShader: COMMON_F + LIT + 'varying vec2 vUv;varying vec3 vW;uniform sampler2D uMap;void main(){vec4 t=texture2D(uMap,vUv);float a=clamp((t.a-.5)/max(fwidth(t.a),1e-4)+.5,0.,1.);if(a<.02)discard;gl_FragColor=vec4(haze(t.rgb*mix(uShade*1.1+.1,vec3(1.),dapple(vW+uSun*.2)),vW),a);}' })), caster(b, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, uSun: U.uSun }, vertexShader: vs('uSun'), fragmentShader: 'precision highp float;varying vec2 vUv;varying vec3 vW;uniform sampler2D uMap;void main(){if(texture2D(uMap,vUv).a<.5)discard;gl_FragColor=vec4(1.);}' }))]; for (const m of this.bird) { m.frustumCulled = false; this.group.add(m); }
  }
  update(dt) {
    super.update(dt); const P = this.path, s = this.game.b.s, t = U.uTime.value, o = this.o; let n = 0; const D = 170, i0 = floor((s - 20) / D); for (let i = max(0, i0); i < i0 + 3; i++) { const r = rng(i * 9173 + 77), side = r() < .5 ? -1 : 1, S = i * D + 60 + r() * 90, m = 2 + r() * 3 | 0; for (let j = 0; j < m && n < FLOCK; j++) { const a = r(), b = r(), w = (t * .22 + a * 9) % 9, walk = w < 5, go = (walk ? w : 5) * .35, q = S + j * 1.2 + b + go, u = side * (5.8 + 2.4 * a); if (tubes(P, q).some(([A, B]) => q > A - 25 && q < B + 25)) continue; const p = P.place(q, u, 0, o); this.birds.setXYZW(n++, p.x, p.y, p.z, (walk ? floor(t * 3 + a * 5) % 2 : b < .5 ? 3 : 2) + (side < 0 ? 0 : 4)); } } this.nene.instanceCount = n; this.birds.needsUpdate = true;
  }
  dispose() { for (const m of this.bird) m.material.dispose(); super.dispose(); }
}
// ---------- what stands there
const ROCK = r => { const k = .55 + .35 * r(), red = r() < .4 ? 1.35 : 1; return [k * .80 * red, k * .46, k * .38]; }, wood = ['#7a5a40', '#6b4d37', '#8a6a4c'];
// a tunnel that lava once ran through
const HOLE = (() => { const L = []; for (let i = 0; i <= 18; i++) { const a = PI * i / 18; L.push([cos(a) * 6.0, i === 0 || i === 18 ? -.4 : .5 + Math.pow(sin(a), .82) * 6.3]); } return L; })();
function tube(W, B, A, E, s0, s1) {
  const P = W.path, a = max(A, s0), b = min(E, s1), o = {}, ring = s => { const p = P.place(s, 0, 0, o); return at(p.x, p.y, p.z, 0, -p.h, 0); }, bump = (s, j) => (.42 * sin(s * .9 + j * 1.7) * sin(s * .37 - j * .8) + .25 * sin(s * 2.3 + j * 2.9)) * (j && j < 18 ? 1 : .3), lit = s => .48 + .52 * Math.exp(-min(s - A, E - s) / 7), n = Math.ceil((b - a) / 1.4), k0 = B.count, m = HOLE.length; B.use(M.rock, '#ffffff');
  for (let i = 0; i <= n; i++) { const s = mix(a, b, i / n), l = lit(s); B.at(ring(s)); for (let j = 0; j < m; j++) { const [x, y] = HOLE[j], d = hypot(x, y - 1), f = 1 + bump(s, j) / d, h = .8 + .35 * sin(j * 2.1 + s * .3); B.col = [1.0 * l * h, .56 * l * h, .44 * l * h]; B.vert(x * f, 1 + (y - 1) * f, 0, -x / d, -(y - 1) / d, 0, j, s); } } for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const q = k0 + i * m + j; B.i.push(q, q + m, q + 1, q + 1, q + m, q + m + 1); } B.at(null);
  for (const [s, dir] of [[A, 1], [E, -1]]) { if (s < s0 || s >= s1) continue; const r = rng(A * 3 + dir), T = ring(s); if (dir < 0) T.multiply(at(0, 0, 0, 0, PI, 0)); B.at(T).use(M.rock, '#ffffff'); const k = B.count, R = 5; for (let i = 0; i <= R; i++) for (let j = 0; j < m; j++) { const [x, y] = HOLE[j], t = i / R, c = .8 + .4 * r(), jig = i && i < R ? 1 : 0, an = PI * j / (m - 1), X = cos(an) * 10.2, Y = j && j < m - 1 ? 1 + Math.pow(sin(an), .8) * 7.6 : -1; B.col = [.52 * c, .27 * c, .21 * c]; B.vert(mix(x, X, t) + (r() - .5) * .8 * jig, mix(y, Y, t) + (r() - .5) * .8 * jig, i === R ? -2.2 : i ? .3 + 1.2 * r() - t * 1.3 : -.05, x * -.05, .3, 1, j, i); } for (let i = 0; i < R; i++) for (let j = 0; j < m - 1; j++) { const q = k + i * m + j; B.i.push(q, q + m, q + 1, q + 1, q + m, q + m + 1); } B.at(null);
    for (let i = 0; i < 70; i++) { const h = (i + r()) / 70 * PI, k = r(), v = new THREE.Vector3(cos(h) * (7.7 + k * 5), max(-.1, .6 + Math.pow(sin(h), .8) * (7.2 + k * 1.6)), -.5 - k * 2.2).applyMatrix4(T), w = .6 + r() * 1.3; boulder(B, v.x, v.y, v.z, w * 1.3, w * .85, w, r() * 6, r, ROCK(r)); } }
}
// an arch the wind has left standing
function arch(W, B, s) {
  const P = W.path, r = rng(s * 11 | 0), T = stand(W, s, 0, .22), n = 26, m = 12, k0 = B.count; B.at(T).use(M.rock, '#ffffff'); for (let i = 0; i <= n; i++) { const t = i / n, a = PI * (1.06 * t - .03), cx = cos(a) * 8.8, cy = -1 + sin(a) * 9.4, fat = 1.0 + 1.3 * abs(cos(a)) ** 1.5 + .25 * sin(i * 1.3); for (let j = 0; j <= m; j++) { const b = j / m * 2 * PI, d = fat * (1 + .16 * sin(b * 3 + i * .9) + .10 * sin(b * 5 - i * 1.7)), nx = cos(a) * cos(b), ny = sin(a) * cos(b), nz = sin(b), c = .8 + .3 * sin(i * .8 + j * 1.1) * sin(j); B.col = [.52 * c, .26 * c, .20 * c]; B.vert(cx + nx * d, cy + ny * d, nz * d * .85, nx, ny, nz, j, i); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = k0 + i * (m + 1) + j; B.i.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); } B.at(null);
  for (let i = 0; i < 120; i++) { const a = PI * (i + r()) / 120, b = r() * 6.28, f = .75 + 1.35 * abs(cos(a)) ** 1.5, v = new THREE.Vector3(cos(a) * (8.8 + cos(b) * f), -1 + sin(a) * (9.4 + cos(b) * f), sin(b) * f * .9).applyMatrix4(T), w = .55 + r() * .75; if (cos(b) < -.3 && a > .5 && a < 2.6 && w > 1) continue; boulder(B, v.x, v.y, v.z, w * 1.2, w * .8, w, r() * 6, r, ROCK(r)); }
  for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, v = new THREE.Vector3(side * (6.6 + r() * 5), .1, (r() - .5) * 6).applyMatrix4(T), w = .35 + r() * 1.1, p = P.near(v.x, v.z, s); P.place(p.s, p.u, w * .2, v); boulder(B, v.x, v.y, v.z, w * 1.2, w * .8, w, r() * 6, r, ROCK(r)); }
}
function cabin(W, B, s, u) {
  const T = stand(W, s, u, .5, .2); B.at(T); B.use(M.stone, '#6a5a52').box(8.4, 1.8, 6, 0, -.3, 0); B.use(M.wood, '#7a4f38').box(7.8, 2.5, 5.4, 0, 1.85, 0); B.use(M.window, '#ffffff', .3).quad([-2.9, 1.5, 2.72], [-1.4, 1.5, 2.72], [-1.4, 2.6, 2.72], [-2.9, 2.6, 2.72], 0, 0).quad([1.3, 1.5, 2.72], [2.8, 1.5, 2.72], [2.8, 2.6, 2.72], [1.3, 2.6, 2.72], 0, 0); B.use(M.wood, '#4c3428').box(1, 2.1, .1, 0, 1.65, 2.73); B.use(M.tin, '#5d6f63', .2); const y = 3.05, h = 5, w = 4.5, d = 3.6; B.quad([-w, y, d], [w, y, d], [w, h, 0], [-w, h, 0]).quad([w, y, -d], [-w, y, -d], [-w, h, 0], [w, h, 0]); B.use(M.wood, '#7a4f38').tri([w - .6, y, d - .5], [w - .6, y, -d + .5], [w - .6, h - .1, 0]).tri([-w + .6, y, -d + .5], [-w + .6, y, d - .5], [-w + .6, h - .1, 0]); B.use(M.zinc, '#55585a').tube([[2.2, 4, -1, .12], [2.2, 5.9, -1, .12]], 8, true); B.use(M.tin, '#8c9490').tube([[6, -.6, -1, 1.1], [6, 1.9, -1, 1.1]], 16, true); B.at(null);
}
export function settle(W, B, w, s0, s1) { const P = W.path, L = []; for (const [a, b] of tubes(P, s0 + 50)) if (b > s0 - 30 && a < s1 + 30) for (const u of [-14, 14]) L.push({ s: (a + b) / 2, u, w: (b - a) / 2 + 5, d: 9 }); if (!P.endless) { const c = P.course.sites.cabin; L.push({ s: c[0], u: c[1], w: 6, d: 5 }); } return L; }
export function* furnish(W, B, wires, s0, s1, r) {
  const P = W.path, o = {}, end = P.endless ? 1e9 : P.finish; W.rails ||= []; const inside = s => tubes(P, s).some(([a, b]) => s > a - 9 && s < b + 9), put = (s, u, w, flat = .75) => { if (abs(u) > P.reach(s, sign(u)) - 2 || inside(s)) return; P.place(s, u, w * .18, o); boulder(B, o.x, o.y, o.z, w * (1 + .5 * r()), w * (flat + .4 * r()), w * (.9 + .5 * r()), r() * 6, r, ROCK(r)); };
  for (let i = 0; i < 46; i++) { const q = r(); put(s0 + r() * 100, (r() < .5 ? -1 : 1) * (4.7 + r() * r() * 5), .06 + .16 * q * q); } yield;   // the loose edge of the trail
  for (let i = 0; i < 20; i++) { const q = r(); put(s0 + r() * 100, (r() < .5 ? -1 : 1) * (8 + r() * 48), .25 + 1.3 * q * q * q); } yield;   // lava bombs
  // jagged ʻaʻā: heaps of black blocks
  if (r() < .55) { const s = s0 + 15 + r() * 70, side = r() < .5 ? -1 : 1, u = 13 + r() * 14; for (let i = 0; i < 26; i++) put(clamp(s + (r() + r() - 1) * 16, s0, s1), side * (u + (r() + r() - 1) * 7), .5 + 1.3 * r() * r(), 1.0); } yield;
  // a low rope between short posts, where silverswords stand near the trail
  if (r() < .6) { const side = r() < .5 ? -1 : 1, a = s0 + 6 + r() * 40, n = 7 + r() * 6 | 0; let was = null; for (let i = 0; i < n; i++) { const s = a + i * 3.4; if (s > s1 || inside(s)) break; const p = P.place(s, side * 5.15, 0, {}); B.use(M.wood, wood[i % 3]).tube([[p.x, p.y - .3, p.z, .05], [p.x, p.y + .58, p.z, .045]], 6, true); if (was) B.use(M.paint, '#cdbb98').tube([0, .25, .5, .75, 1].map(t => [mix(was.x, p.x, t), mix(was.y, p.y, t) + .50 - .30 * t * (1 - t) * 1.6, mix(was.z, p.z, t), .014]), 5); was = p; } } yield;
  // trail posts, now and then
  for (let s = Math.ceil(s0 / 75) * 75; s < s1; s += 75) if (s > 20 && s < end && !inside(s)) { B.at(stand(W, s, (s / 75) % 2 ? 5.5 : -5.5)); B.use(M.wood, wood[1]).box(.14, 1.5, .14, 0, .55, 0); B.use(M.sign, '#e8d9b8').box(.10, .16, .01, 0, 1.08, .076); B.at(null); }
  if (s0 <= 45 && s1 > 45) board(B, stand(W, 45, 6.3, -.25), 'park', 'HALEAKALĀ'); if (P.endless ? s0 % 1000 === 200 : s0 <= 640 && s1 > 640) board(B, stand(W, P.endless ? s0 + 40 : 640, 5.9, -.2), 'nene'); yield;
  for (const [a, b] of tubes(P, s0 + 50)) if (b > s0 && a < s1) { tube(W, B, a, b, s0, s1); if (a >= s0 && a < s1) for (const side of [-1, 1]) W.rails.push({ side, a, b, u: 5.62, top: 5, half: .3 }); } yield; for (const s of arches(P, s0 + 50)) if (s >= s0 && s < s1) arch(W, B, s); if (!P.endless) { const c = P.course.sites.cabin; if (c[0] >= s0 && c[0] < s1) cabin(W, B, ...c); }
}
// two pillars of stacked lava rock and a heavy beam
export function gate(B, s) {
  const T = stand(this, s, 0), r = rng(31), v = new THREE.Vector3(); for (const x of [-5.5, 5.5]) { B.at(T).use(M.rock, '#7a4638').tube([[x, -.6, 0, .95], [x, 2.2, 0, .82], [x, 4.4, 0, .70]], 14, true); B.at(null); for (let i = 0; i < 64; i++) { const y = -.1 + i / 64 * 4.5, a = i * 2.4, R = mix(.86, .62, y / 4.4), w = .26 + .14 * r(); v.set(x + cos(a) * R, y, sin(a) * R).applyMatrix4(T); boulder(B, v.x, v.y, v.z, w * 1.25, w * .8, w, a, r, ROCK(r)); } }
  const f = q => { v.set(...q).applyMatrix4(T); return [v.x, v.y, v.z]; }; B.use(M.wood, '#7d5a40'); beam(B, f([-6.9, 4.75, 0]), f([6.9, 4.75, 0]), .46, .50, .3); B.use(M.wood, '#69482f'); beam(B, f([-6.3, 4.30, .32]), f([6.3, 4.30, .32]), .14, .26, .6); beam(B, f([-6.3, 4.30, -.32]), f([6.3, 4.30, -.32]), .14, .26, .1);
  for (const x of [-5.5, 5.5]) { const R = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 2 * PI; R.push([x + .02 * sin(a * 3), 4.72 + cos(a) * .34, sin(a) * .30, .035]); } B.at(T).use(M.paint, '#cdbb98').tube(R, 6); B.at(null); }
}
