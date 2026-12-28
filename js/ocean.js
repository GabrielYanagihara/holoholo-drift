// The sea beside the road: turquoise over the sand, deep blue further out, with waves that stand up, curl over and break, whitewater that runs up the beach,
// spray on the lava and a blowhole. Far out it turns into the painted sea of the sky picture, so nobody sees where the one ends and the other begins.
//
//   const sea = new Coast({ side: 1, down: s => 14, out: s => 28, sand: s => 0, step })   in the land's file, once.
//      side: 1 right, -1 left of the road. down: how far the water lies below the road, out: how far away the waterline is, sand: 1 beach, 0 lava ledge (soft in between). all three change slowly with s (over 100 m or more)
//      wave: { L: metres from wave to wave, T: seconds between them, H: height, at: metres from the waterline where they break, run: how far they wash up the sand, out: 0 to 2, how soon the white water clears }
//      tint: { pale, turq, mid, deep, foam } colours as they shall look on the screen
//   sea.rise(path, s, u, inland)    in the land's rise(), for every u on the sea's side: the land down to the water and on under it. inland: how high the land would be without a sea
//   sea.at(path, s, u) -> { c, y, b }     c: metres from the waterline (more than 0: water), y: the water's surface above the middle of the road at s, b: 1 sand, 0 lava
//   yield* sea.make(W, G, s0, s1, z, { spray: 1, blow: [[s, c]] })     in the land's extra(): the finer shore, the sea and its spray for one piece of land. blow: blowholes
//   sea.across(path, s, c)          the u of a place c metres off the waterline (less than 0: on land)
//   sea.pool(W, G, a, b, c, d, z)   still water between s a..b and u c..d;  sea.surfer(W, G, kit, s, z, dir, size)   somebody who rides the waves off metre s (one draw each)
//   sea.point(path, s, c, up)       a point c metres off the waterline, up metres above the still water, near metre s of the road
// The road runs downhill for kilometres and the sea has to stay beside it, so the water follows the road: it is one sheet that leans as the road falls, straight across. No picture shows it.
import { THREE, U, COMMON_F, mat, hex, clamp, mix, sst, sin, cos, abs, max, min, floor, rng } from './common.js';
import { EL0, EL1 } from './sky.js';
import { around } from './light.js';

const wrap = 4096, kept = new WeakMap();
export class Coast {
  constructor(o) { Object.assign(this, { side: 1, down: () => 12, out: () => 28, sand: () => 0, slope: .085, wave: { L: 24, T: 6.4, H: 1.7, at: 6 }, tint: {}, far: [80, 330] }, o); this.id = {}; }
  // metre by metre: where the road is (z), the waterline (x), the water (y), what the shore is made of (b), and how the coast runs there (q, k). measured from the road's own zero
  knot(path, i) {
    let K = kept.get(path); if (!K || K.r !== path.r) kept.set(path, K = { r: path.r, m: new Map(), lo: 0 }); let e = K.m.get(i); if (e) return e; if (K.m.size > 9000) K.m.clear();
    const n = path.n - 1, L = (a, s) => a[clamp(s + path.o, 0, n)]; let x = 0, y = 0; for (const d of [-36, -18, 0, 18, 36]) { x += L(path.x, i + d) / 5; y += L(path.y, i + d) / 5; }
    e = { x: x + this.side * this.out(i, path), y: y - this.down(i, path), z: L(path.z, i), b: clamp(this.sand(i, path)) }; K.m.set(i, e); return e;
  }
  // the metre of road that lies at a depth z of the world
  along(path, s, z) { for (let k = 0; k < 5; k++) { const i = clamp(s + path.o, 0, path.n - 1.001), j = i | 0, f = i - j, d = path.z[j] + (path.z[j + 1] - path.z[j]) * f - z; if (abs(d) < .02) break; s += clamp(d / max(.34, cos(path.h[j])), -30, 30); } return s; }
  slip(path, s, o) { const i = floor(s), f = s - i, a = this.knot(path, i), b = this.knot(path, i + 1); o.x = mix(a.x, b.x, f); o.y = mix(a.y, b.y, f); o.b = mix(a.b, b.b, f); const p = this.knot(path, i - 9), q = this.knot(path, i + 10), g = (q.x - p.x) / min(-1, q.z - p.z); o.q = 1 / Math.hypot(1, g); o.g = g; return o; }
  at(path, s, u, o = TMP) {
    const i = clamp(s + path.o, 0, path.n - 1.001), j = i | 0, f = i - j, l = a => a[j] + (a[j + 1] - a[j]) * f, h = l(path.h), x = l(path.x) + cos(h) * u, z = l(path.z) + sin(h) * u, e = this.along(path, s - sin(h) * u, z);
    this.slip(path, e, o); o.c = this.side * (x - o.x) * o.q; o.y -= l(path.y); o.s = e; return o;
  }
  point(path, s, c, up = 0, o = {}) { const k = this.slip(path, s, {}), z = this.knot(path, floor(s)).z; o.x = k.x + this.side * c / k.q - path.ox; o.y = k.y + up - path.oy; o.z = mix(z, this.knot(path, floor(s) + 1).z, s - floor(s)) - path.oz; o.b = k.b; return o; }
  // how far right (or left) of the road one has to go at metre s to stand c metres from the waterline
  across(path, s, c) { let u = 30; for (let i = 0; i < 4; i++) { const k = this.at(path, s, this.side * u, TMP2); u += (k.c - c) * -1; } return this.side * u; }
  // the shore: sand that falls evenly into the water, or ledges of lava one above the other
  shore(s, u, k) {
    const c = k.c, wob = 1.9 * sin(s * .19 + 2.1 * sin(s * .053)) + 1.3 * sin(s * .47 + u * .21), q = -c + wob * (1 - k.b); let r = 0, d = 0;
    if (k.b > .001) d = c > 0 ? -this.slope * min(c, 60) : this.slope * -c + .55 * sst(13, 21, -c) + .10 * sin(s * .33 + c * .2) * sst(4, 12, -c);
    if (k.b < .999) r = -3.4 + 5.0 * sst(-1.6, .9, q) + 2.3 * sst(5.5, 7.4, q) + 2.9 * sst(11, 13.2, q) + 3.2 * sst(17, 20, q) + .10 * max(0, q) + (.40 * sin(s * .83 + u * 1.1) + .30 * sin(s * 1.7 - u * .9)) * sst(-1, 1, q);
    return k.y + mix(r, d, k.b);
  }
  rise(path, s, u, inland) { const a = abs(u); if (a < 6.2) return inland; const k = this.at(path, s, u), h = this.shore(s, u, k), w = sst(6.2, mix(13, 15, k.b), a); return mix(inland, min(h, mix(inland + .5, 1e3, k.b * 0)), w); }
  *make(W, G, s0, s1, z = 0, { spray = 1, blow = [] } = {}) {
    const { path } = W, { side } = this, far = path.length - 30;
    // ---- the shore in finer steps than the rest of the land
    { const Us = [7.5]; while (Us.at(-1) < 69) Us.push(min(70, Us.at(-1) + (Us.at(-1) < 38 ? 1.5 : 4))); const n = Us.length, P = [], N = [], R = [], I = [], o = {}, q = {}, a = new THREE.Vector3(), b = new THREE.Vector3(); let rows = 0;
      for (const m of G.children) { if (m.material !== W.landMat || m.userData.own) continue; const g = m.geometry, A = g.attributes.aR.array, J = [], X = g.index.array; for (let i = 0; i < X.length; i += 3) if (!(A[X[i] * 2] * side > 7.4 && A[X[i + 1] * 2] * side > 7.4 && A[X[i + 2] * 2] * side > 7.4)) J.push(X[i], X[i + 1], X[i + 2]); if (J.length < X.length) g.setIndex(J); }
      for (let s = s0; s <= s1 + .01; s += 2) { const lim = path.reach(s, side); for (let j = 0; j < n; j++) { const u = side * min(Us[j], max(lim, 4.35 + j * .05)); path.place(s, u, 0, o); P.push(o.x, o.y, o.z); R.push(u, s - z); path.place(s, u + .4, 0, q); a.set(q.x - o.x, q.y - o.y, q.z - o.z); path.place(s + .5, u, 0, q); b.set(q.x - o.x, q.y - o.y, q.z - o.z); a.cross(b).normalize(); if (a.y < 0) a.negate(); N.push(a.x, a.y, a.z); } if (++rows % 12 === 0) yield; }
      for (let r = 0; r < rows - 1; r++) for (let j = 0; j < n - 1; j++) { const k = r * n + j; I.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 2)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, W.landMat); m.userData.own = 1; G.add(m); yield; }
    // ---- the water
    const S = W.seaMat ||= this.mats(W), Cs = this.columns ||= columns(this.wave), n = Cs.length, P = [], A = [], D = [], I = [], k = {}, dz = 2; let rows = 0;
    for (let s = s0; s <= s1 + .01; s += dz) { const e = this.slip(path, s, k), zz = this.knot(path, s).z - path.oz, X = e.x - path.ox, Y = e.y - path.oy; for (const c of Cs) { P.push(X + side * c / e.q, Y + (c < 0 ? e.b * (this.slope * -c + .05) : 0), zz); A.push(c, s - z, e.b, 0); D.push(side * e.q, -side * e.g * e.q); } rows++; }
    for (let r = 0; r < rows - 1; r++) for (let j = 0; j < n - 1; j++) { const q = r * n + j; I.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aSea', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(D, 2)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 6; const m = new THREE.Mesh(g, S.sea); m.renderOrder = 51; m.userData.fine = 1; G.add(m); yield;
    // ---- spray
    if (!spray) return; const r = rng(floor(s0) * 7 + 3), F = [], V = [], H = [], q = {}; const lite = W.lite ? .4 : 1;
    const puff = (s, c, up, kind, v, size, seed) => { const e = this.slip(path, s, k), p = this.point(path, s, c, up, q); F.push(p.x, p.y, p.z, kind); V.push(...v, size); H.push(s - z, seed, side * e.q, -side * e.g * e.q); };
    for (let s = s0; s < s1; s += 2.6 / lite) { const e = this.slip(path, s, k).b; if (e < .5) { if (sin(s * .13) + sin(s * .047 + 2) < -.5) continue; const seed = r(); for (let i = 0; i < 9 * spray; i++) puff(s + (r() - .5) * 3, .4, .3, 0, [(r() - .5) * 2.6, 3.2 + 6.2 * r() * r() + 1.5 * r(), -.6 - 2.6 * r()], .5 + .75 * r(), seed + r() * .03); } else for (let i = 0; i < 4 * spray; i++) puff(s + r() * 2.6, 0, 0, 1, [(r() - .5) * 1.2, .8 + 2.2 * r(), r()], .35 + .55 * r(), r()); }
    for (const [s, c] of blow) if (s >= s0 && s < s1) for (let i = 0; i < 70; i++) { const t = r(); puff(s + (r() - .5) * .7, c, 2.2, 2, [(r() - .5) * 1.7, 5 + 9.5 * t, -.4 - 1.8 * r()], .45 + .7 * r() * (.6 + t), r()); }
    if (F.length) { const sg = new THREE.InstancedBufferGeometry(), pl = QUAD; sg.index = pl.index; sg.setAttribute('position', pl.attributes.position); sg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(F), 4)); sg.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(V), 4)); sg.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(H), 4)); sg.instanceCount = F.length / 4; around(sg, 'aAt', 14); const m2 = new THREE.Mesh(sg, S.spray); m2.renderOrder = 56; m2.userData.fine = 1; G.add(m2); }
  }
  // still water: a stream between s from a to b and u from c to d, at the height of the sea there
  pool(W, G, a, b, c, d, z = 0) { const { path } = W, S = W.seaMat ||= this.mats(W), P = [], A = [], D = [], I = [], n = 13, m = max(2, Math.round((b - a) / 3)), o = {}; for (let i = 0; i <= m; i++) for (let j = 0; j < n; j++) { const s = mix(a, b, i / m), u = mix(c, d, j / (n - 1)), p = path.at(s, o), y = this.at(path, s, u, TMP2).y; P.push(p.x + cos(p.h) * u, p.y + y - .04, p.z + sin(p.h) * u); A.push(this.wave.at * .55, s - z, 1, 1); D.push(1, 0); } for (let i = 0; i < m; i++) for (let j = 0; j < n - 1; j++) { const q = i * n + j; I.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aSea', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(D, 2)); g.setIndex(I); g.computeBoundingSphere(); const M = new THREE.Mesh(g, S.sea); M.renderOrder = 50; M.userData.fine = 1; G.add(M); }
  // somebody who rides the waves off metre s, again and again. kit: a Kit whose x runs along the board. dir: 1 along the road, -1 against it. size: a little larger than life, or nobody sees them
  surfer(W, G, kit, s, z = 0, dir = 1, size = 1.5) {
    const { path } = W, { L, T, H } = this.wave, g = kit.geo(), m = new THREE.Mesh(g, W.kit), X = [], w = this.side; for (let i = -14; i <= 14; i++) { const e = this.slip(path, s + i * 4, {}); X.push({ ...this.point(path, s + i * 4, 0, 0), q: e.q, g: e.g }); }
    m.userData.fine = 1; { const b = new THREE.Box3(); for (const p of X) b.expandByPoint(v2.set(p.x, p.y, p.z)); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += this.wave.at; } m.onAfterRender = () => m.matrixWorld.copy(G.matrixWorld); const M = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), l0 = s - z;
    m.onBeforeRender = () => { const t = U.uTime.value; let l = l0, cc = 0, k = 0, cb = 0, e = 0; for (let i = 0; i < 3; i++) { const f = .5 - t / T - bow(l); cc = L * (f - floor(f)); k = Math.round(cc / L + t / T + bow(l) - .5); cb = this.wave.at * (.72 + .34 * sin(l * .043 + k * 2.4) + .22 * sin(l * .11 + k * 5.1)); if (!i) e = this.wave.at * 1.12 - cc; l = l0 + dir * clamp(e * 1.15 - 26, -50, 50); }
      const on = sst(-6, 0, e) * sst(48, 42, e), h = H * (.62 + .38 * hw(((k % 97) + 97) % 97, 3) + .20 * sin(l * .037 + k * 1.7)), j = clamp((l - l0) / 4 + 14, 0, 27.99), a = X[j | 0], b = X[(j | 0) + 1], f = j % 1, c = cc - H * .32, near = sst(cb + L * .62, cb + 1, cc) * mix(.3, 1, sst(cb - H * 4.5, cb - .4, cc));
      v.set(mix(a.x, b.x, f) + w * a.q * c, mix(a.y, b.y, f) + h * near * .66 + .1, mix(a.z, b.z, f) - w * a.g * a.q * c); x.set(b.x - a.x, 0, b.z - a.z).normalize().multiplyScalar(dir); x.x -= w * a.q * .35; x.y = .12 * sin(t * 1.3 + s); x.normalize(); const q = new THREE.Vector3().crossVectors(x, y).normalize(), n = new THREE.Vector3().crossVectors(q, x), z_ = size * max(on, 1e-4); M.makeBasis(x, n, q).scale(v2.set(z_, z_, z_)).setPosition(v); m.matrixWorld.multiplyMatrices(G.matrixWorld, M); };
    G.add(m);
  }
  mats(W) {
    const T = { pale: '#a9efe0', turq: '#2fc3c6', mid: '#1373b4', deep: '#0f4a9c', foam: '#fbfeff', ...this.tint }, w = this.wave, u = { uSkyT: U.uSkyT, uNoise: U.uNoise, uW: { value: new THREE.Vector4(w.L, w.T, w.H, w.at) }, uRun: { value: w.run ?? 7 }, uCol: { value: ['pale', 'turq', 'mid', 'deep', 'foam'].map(k => hex(T[k])) }, uFade: { value: new THREE.Vector2(...this.far) }, uOut: { value: w.out ?? 0 } };
    const S = { sea: mat({ transparent: true, vertexShader: SEA_V, fragmentShader: SEA_F, uniforms: u }), spray: mat({ transparent: true, depthWrite: false, vertexShader: SPRAY_V, fragmentShader: SPRAY_F, uniforms: u }) }; W.mats.push(S.sea, S.spray); return S;
  }
}
// how a crest runs, the same sums as WAVES does on the graphics chip
const hw = (x, y) => { const f = q => q - floor(q); x = f(x * .1234 + .17); y = f(y * .4562 + .17); const d = x * (x + 45.32) + y * (y + 45.32); return f((x + d) * (y + d)); }, bow = l => .16 * sin(l * .031) + .10 * sin(l * .083 + 2) + .035 * sin(l * .27 + 1);
const v2 = new THREE.Vector3(), TMP = {}, TMP2 = {}, QUAD = new THREE.PlaneGeometry(1, 1);
// where the net of the water has its lines: close together where waves break
const columns = w => { const out = [-15, -12, -10, -8.5, -7, -6, -5, -4, -3, -2, -1.2, -.5], fine = min(1.0, w.L / 44), e = w.at * 1.5 + 8; let c = 0, d = fine; while (c < 430) { out.push(c); if (c > e) d = min(d * 1.09, c < w.L * 3 + e ? w.L / 11 : 40); c += d; } out.push(440); return out; };

// ---------- one wave after another. c: metres from the waterline, l: metres along the shore
const WAVES = /* glsl */`
uniform vec4 uW;uniform float uRun,uOut;
float hw(vec2 p){p=fract(p*vec2(.1234,.4562)+.17);p+=dot(p,p+45.32);return fract(p.x*p.y);}
// the waves do not run in quite straight
float bow(float l){return .16*sin(l*.031)+.10*sin(l*.083+2.)+.035*sin(l*.27+1.);}
// x: how far behind (+) or before (-) the crest. y: how far the crest still has to go. z: which wave. w: where it breaks
vec4 crest(float c,float l){float p=c/uW.x+uTime/uW.y+bow(l),k=floor(p),x=(p-k-.5)*uW.x;return vec4(x,c-x,k,uW.w*(.72+.34*sin(l*.043+k*2.4)+.22*sin(l*.11+k*5.1)));}
float tall(float l,float k){return uW.z*(.62+.38*hw(vec2(mod(k,97.),3.))+.20*sin(l*.037+k*1.7));}
float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
// height, reach forward of the curling lip, how far it is broken
vec3 wave(float c,float l,float b){vec4 q=crest(c,l);float x=q.x,cc=q.y,cb=q.w,H=tall(l,q.z),L=uW.x;
 float near=ss(cb+L*.62,cb+1.,cc),g=mix(.16,1.,near)*mix(.30,1.,ss(cb-uW.z*4.5,cb-.4,cc))*ss(-3.,2.,cc),brk=ss(cb+uW.z*.5,cb-uW.z*2.,cc);
 float w=x<0.?mix(L*.17,uW.z*.62,near):mix(L*.20,uW.z*2.2,near),s=exp(-x*x/(w*w)),h=H*g*(s-.13*exp(-pow(x/w+1.9,2.)));
 float curl=H*g*ss(cb+uW.z*2.4,cb-.3,cc)*(1.-.7*brk)*s*s*s*1.0;return vec3(h,curl,brk)*vec3(mix(.42,1.,b),b,1.);}
`;
const SEA_V = 'attribute vec4 aSea;attribute vec2 aDir;uniform float uTime;varying vec3 vW;varying vec4 vS;varying float vH,vQ;' + WAVES + /* glsl */`
void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;float c=aSea.x,b=aSea.z;vec3 q=wave(max(c,0.),aSea.y,b);q.xy*=smoothstep(-.5,1.5,c);q.x=max(q.x,-.045*max(c,0.));q*=1.-aSea.w;
 // a long swell under it all
 float far=smoothstep(4.,40.,c);vQ=aSea.w;w.y+=q.x+far*(1.-.8*aSea.w)*(.16*sin(c*.11+uTime*.9+aSea.y*.05)+.10*sin(aSea.y*.13-uTime*.7+c*.07));w.xz-=aDir*q.y;w.y-=q.y*q.y*.10;
 vW=w;vS=vec4(c,aSea.y,b,q.z);vH=q.x;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const SEA_F = COMMON_F + WAVES + /* glsl */`
varying vec3 vW;varying vec4 vS;varying float vH,vQ;uniform sampler2D uSkyT,uNoise;uniform vec3 uCol[5];uniform vec2 uFade;
float n1(vec2 p){return texture2D(uNoise,p*.0625).b;}float f1(vec2 p){return texture2D(uNoise,p*.0625).r;}
// lace: what is left of the foam between the bubbles
float lace(vec2 p,float w){float a=f1(p),b=f1(p*1.9+7.3);return max(smoothstep(w,w*.35,abs(a-.5)),smoothstep(w*.8,w*.25,abs(b-.5)));}
void main(){clipAt(vW);float c=vS.x,l=vS.y,b=vS.z;vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;vec4 q=crest(max(c,0.),l);float x=q.x,cc=q.y,cb=q.w,H=uW.z;
 float a0=n1(vec2(l*.06,c*.05+uTime*.02)),a1=f1(vec2(l*.30+uTime*.05,c*.55+uTime*.35)),a2=f1(vec2(l*1.3-uTime*.1,c*2.1+uTime*.6)),px=fwidth(c)+fwidth(l)*.4;
 // colour by depth
 float d=c*mix(1.7,1.,b)+(a0-.5)*26.*smoothstep(2.,30.,c)+(a1-.5)*5.;vec3 o=mix(uCol[0],uCol[1],smoothstep(-1.,uW.w*.8+5.,d));o=mix(o,uCol[2],smoothstep(uW.w+14.,uW.w*1.5+64.,d));o=mix(o,uCol[3],smoothstep(uW.w+60.,uW.w*2.+150.,d));
 // strokes of light and dark, as they are painted further out
 float ch=mix(a1,.5,smoothstep(.4,2.5,px*.5))*.62+mix(a2,.5,smoothstep(.12,.8,px*.5))*.38;o*=.80+.40*ch;o=mix(o,o*vec3(.70,.82,.96),smoothstep(.56,.70,a0)*.5*smoothstep(12.,50.,c));
 // the face of a wave stands against the light: glassy green in the thin part, dark at its foot
 vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));if(n.y<0.)n=-n;float st=clamp(1.-n.y,0.,1.),hk=clamp(vH/H,0.,1.2);n=normalize(n+vec3(a2-.5,0.,a1-.5)*.35);
 o*=mix(1.,.72+.42*max(dot(n,uSun),0.)+.10,.75);float face=smoothstep(.05,.35,st)*smoothstep(1.,-1.,x);o=mix(o,uCol[1]*vec3(.52,.80,.80),face*smoothstep(.55,.1,hk)*.6);o=mix(o,mix(uCol[0],uCol[1],.45)*1.04,smoothstep(.42,.95,hk)*face*.85);
 float fr=pow(1.-max(dot(n,v),0.),4.);o=mix(o,texture2D(uSkyT,vec2(atan(v.x,-v.z)/6.2831853+.5,.42)).rgb,fr*.30*(1.-smoothstep(40.,160.,dist)));
 float gl=pow(max(dot(normalize(uSun+v),n),0.),220.)*step(.52,a2);o+=gl*.6*vec3(1.,.97,.86);
 // foam: the lip, the white water in front of a broken wave and what it leaves behind, and lines of it on the open sea
 float brk=ss(cb+H*.5,cb-H*2.,cc),old=ss(cb,cb-H*5.,cc),foam=0.,fn=f1(vec2(l*.9,c*.9+uTime*.9)),fn2=n1(vec2(l*4.3,c*4.3+uTime*2.6));
 float lip=ss(cb+H*2.6,cb+H*.2,cc)*smoothstep(H*.30,0.,abs(x+H*.05)+.35*H*(fn-.5));
 float roll=brk*smoothstep(-H*1.5,-H*.5,x+H*.7*(fn2-.5))*smoothstep(H*mix(1.2,3.6-uOut,old),-.2,x+H*2.*(fn-.5));
 float after=brk*smoothstep(0.,.6,x)*exp(-max(x,0.)/(uW.x*.33/(1.+uOut)));foam=max(lip,roll);foam=max(foam,lace(vec2(l*.62,c*.62+uTime*.25),.02+.15*after)*step(.05,after));
 float in_=smoothstep(cb+H*3.,cb*.4,c)*b;foam=max(foam,lace(vec2(l*.5+uTime*.03,c*.42+uTime*.10),.060*in_)*step(.05,in_)*.85);
 float rk=(1.-b)*smoothstep(9.,.3,c+3.*(a1-.5)+2.2*sin(uTime*.9+l*.2));foam=max(foam,lace(vec2(l*.55+uTime*.08,c*.6-uTime*.12),.03+.20*rk)*step(.04,rk));foam=max(foam,smoothstep(1.7+.7*sin(uTime*1.1+l*.35),.2,c+1.6*(fn-.5))*(1.-b));
 float line=f1(vec2(l*.050+3.,c*.30-uTime*.05)),wc=smoothstep(.655,.675,line+.10*(a1-.5))*smoothstep(.42,.56,a2+.12)*smoothstep(uW.w+8.,uW.w+40.,c);foam=max(foam,wc*.92);
 float al=1.;
 // whatever is thin on the sand: it runs up, stops, and sinks away
 if(b>.02){float P0=fract(uTime/uW.y+bow(l)-.5),up=smoothstep(0.,.30,P0)*(1.-smoothstep(.34,.98,P0)),R=uRun*b*(.35+.75*up)*(.72+.35*sin(l*.09+1.)+.28*(f1(vec2(l*.5,2.))-.5)),e=c+R;
  if(c<2.5){float wet=smoothstep(-uRun*1.12-.8,-uRun*.8,c+.8*(a1-.5));float film=smoothstep(-.03,.10,e);vec3 thin=mix(uCol[0],uCol[1],.25)*.98;float edge=smoothstep(.55,.10,abs(e-.22)+.30*(fn2-.5)),lc=lace(vec2(l*.75,(c-R*.5)*.85),.11*smoothstep(4.5,.2,e)+.03)*film;
   vec3 sk=vec3(.62,.76,.90);vec3 sw=mix(vec3(.33,.25,.17),sk,.10+.42*fr);vec3 w2=mix(thin,uCol[4],clamp(edge+lc*.85,0.,1.));float k=smoothstep(2.5,.6,c);float aw=mix(.40*wet,mix(.48,.97,max(edge,lc)),film);vec3 cw=mix(sw,w2,film);o=mix(o,cw,k);foam*=1.-k*.75;al=mix(1.,aw,k*b);}
 }else al=step(-3.,c);
 foam=clamp(foam,0.,1.)*(1.-vQ);foam=smoothstep(.18,.62,foam);vec3 fc=uCol[4]*mix(vec3(.74,.86,.95),vec3(1.),smoothstep(.30,.62,fn2*.5+fn*.5+.25*n.y));o=mix(o,fc,foam);al=max(al,foam*b);
 float sh=dist<90.?mix(shade1(vW+vec3(0.,.05,0.)),1.,smoothstep(45.,85.,dist)):1.;o*=mix(vec3(.62,.72,.88),vec3(1.),sh);
 // and far out the painted sea
 vec3 r=-v;float el=degrees(asin(clamp(r.y,-1.,1.))),k=smoothstep(uFade.x,uFade.y,dist);vec3 p=texture2D(uSkyT,vec2(atan(r.x,-r.z)/6.2831853,clamp((el-(${EL0.toFixed(1)}))/${(EL1 - EL0).toFixed(1)},.004,.998))).rgb;
 o=mix(o,p,k);if(al<.01)discard;gl_FragColor=vec4(o,al);}`;
const SPRAY_V = 'attribute vec4 aAt,aV,aH;uniform float uTime;varying vec2 vQ;varying float vA,vR;varying vec3 vW;' + WAVES + /* glsl */`
void main(){vec3 w=(modelMatrix*vec4(aAt.xyz,1.)).xyz,to=cameraPosition-w;float kind=aAt.w,l=aH.x,sd=aH.y,T=uW.y,a,A,size=aV.w;vec3 n=vec3(aH.z,0.,aH.w),t=vec3(-n.z,0.,n.x);
 if(kind<.5){float p=.02+uTime/T+bow(l),k=floor(p-.5),big=.25+.9*hw(vec2(mod(k,89.),floor(sd*37.)));a=(p-.5-k)*T-fract(sd*61.)*.30;float life=.6+.75*big;A=step(0.,a)*smoothstep(life,life*.35,a)*smoothstep(0.,.05,a);vec3 V=t*aV.x+vec3(0.,aV.y*sqrt(big),0.)+n*aV.z;w+=V*a-vec3(0.,4.9*a*a,0.);size*=(.45+1.6*a)*mix(.7,1.25,big);}
 else if(kind<1.5){float cc=uW.x*fract(.5-uTime/T-bow(l));vec4 q=crest(cc,l);a=(q.w-cc)*T/uW.x-fract(sd*7.)*.5;float H=tall(l,q.z);A=step(0.,a)*smoothstep(1.25,.3,a)*.8;w+=n*(cc+aV.z*.9*H+a*1.2)+vec3(0.,H*(.55+.55*fract(sd*13.))+aV.y*a-2.6*a*a,0.)+t*aV.x*a;size*=(.5+1.3*a)*uW.z*.75;}
 else{float P=9.,p=uTime/P+.13,k=floor(p),on=.45+.55*hw(vec2(mod(k,83.),7.));a=(p-k)*P-sd*1.5;float life=2.*aV.y*on/9.8*.98;A=step(0.,a)*smoothstep(life,life*.45,a)*.95;vec3 V=t*aV.x+vec3(0.,aV.y*on,0.)+n*aV.z;w+=V*a-vec3(0.,4.9*a*a,0.);size*=.5+1.0*a;}
 float d=length(to);A*=smoothstep(330.,200.,d);vA=A;vR=sd*43.;vQ=position.xy*2.;if(A<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 f=normalize(cameraPosition-w),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r);w+=(r*position.x+u*position.y)*size*2.;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const SPRAY_F = COMMON_F + /* glsl */`varying vec2 vQ;varying float vA,vR;varying vec3 vW;uniform sampler2D uNoise;uniform vec3 uCol[5];
void main(){clipAt(vW);float r=length(vQ),n=texture2D(uNoise,(vQ*1.9+vR*3.7)*.0625).r,m=texture2D(uNoise,(vQ*5.+vR*1.3)*.0625).b;float k=1.-r-(n-.5)*1.5-(m-.5)*.35-(1.-vA)*.55;float a=smoothstep(.02,.26,k)*min(1.,vA*1.6);if(a<.01)discard;
 vec3 c=mix(vec3(.74,.87,.96),uCol[4],smoothstep(-.35,.45,vQ.y+.6*(n-.5)+.2));gl_FragColor=vec4(haze(c,vW),a*.92);}`;
