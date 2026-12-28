// Everything small that flies: spray, sand, gravel, dust, petals, leaves, sparks.
import { THREE, U, COMMON_F, WETNESS, mat, clamp } from './common.js';
import { stage } from './stage.js';
const PIC = n => new URL('../fx/' + n + '.webp', import.meta.url).href;
// k: 0 a drop, 1 a puff of dust, 2 a petal or leaf, 3 a sheet of spray, 4 the splash ring, 5 a ripple lying on the water, 6 mist,
// 7 a sculpted cloud of dust or smoke (cell 0 to 3: which of the four), 8 a stone or a crumb (cell 0 to 15), 9 a grain of sand, 10 a spark, 11 a fan of sand (cells as for 3)
const SPECK_V = /* glsl */`
uniform float uT;uniform vec3 uSun,uGo;attribute vec4 aAt,aDir,aCol,aEx;varying vec4 vC;varying vec2 vQ,vUp;varying vec3 vW;varying float vK;varying vec4 vE;
void main(){vQ=position.xy*2.;vC=aCol;vK=aDir.w;vE=aEx;vW=aAt.xyz;vUp=vec2(0.,1.);if(vK>6.5&&vK<8.5&&dot(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),uSun)>0.)vQ.x=-vQ.x;vec4 c=viewMatrix*vec4(aAt.xyz,1.);
 if(vK>4.5&&vK<5.5){vec4 q=vec4(aAt.xyz+vec3(vQ.x,0.,vQ.y)*aAt.w,1.);q.y+=dot(vec2(vQ.x,vQ.y)*aAt.w,aDir.xz)+.012;vW=q.xyz;gl_Position=projectionMatrix*(viewMatrix*q);return;}
 vec3 d=mat3(viewMatrix)*(aDir.xyz-(vK>8.5&&vK<10.5?uGo*aEx.w:vec3(0.)));float l=length(d.xy);vec2 x=l>1e-4?d.xy/l:vec2(1.,0.),y=vec2(-x.y,x.x);l=min(l,.45);float st=aAt.w+l*.5,w=aAt.w;
 if(vK>1.5&&vK<2.5){float a=uT*5.+aAt.x*3.;x=vec2(cos(a),sin(a));y=vec2(-x.y,x.x)*(.35+.65*abs(sin(a*1.3+aAt.y)));float z=smoothstep(.9,2.6,-c.z);st=aAt.w*z;w*=.62*z;}
 if(vK>2.5&&vK<6.5){if(vK<3.5){float a=aEx.z;vec2 r=vec2(cos(a),sin(a));if(l<1e-4)x=vec2(1.,0.);x=mat2(r.x,r.y,-r.y,r.x)*x;y=vec2(-x.y,x.x);if(y.y<0.)y=-y;c.xy+=x*aAt.w*.80;st=aAt.w;w=aAt.w*(1.+.0*l);}else if(vK<4.5){vec3 u=mat3(viewMatrix)*vec3(0.,1.,0.);y=normalize(u.xy+vec2(1e-4,0.));x=vec2(y.y,-y.x)*aEx.z;st=aAt.w;c.xy+=y*aAt.w*.76;}else{float a=aEx.z+uT*.3*sign(aEx.z);x=vec2(cos(a),sin(a));y=vec2(-x.y,x.x);st=aAt.w;}vUp=vec2(dot(x,vec2(0.,1.)),dot(y,vec2(0.,1.)));}
 if(vK>6.5){vec2 q=position.xy*2.;if(vK<8.5){float a=aEx.z;x=vec2(cos(a),sin(a));y=vec2(-x.y,x.x);st=aAt.w*(vK<7.5?1.+min(l*.25,.35):1.);w=aAt.w;if(vK<7.5)c.y+=aAt.w*.55;}else if(vK<9.5){st=aAt.w+l*.5;w=aAt.w;}else if(vK<10.5){st=aAt.w*2.+l*.5;w=max(aAt.w,-c.z*.0021);}else{st=aAt.w;w=aAt.w;float a=aEx.z;x=mat2(cos(a),sin(a),-sin(a),cos(a))*x;y=vec2(-x.y,x.x);if(y.y<0.)y=-y;c.xy+=x*aAt.w*.80;}
  c.xy+=x*q.x*st+y*q.y*w;gl_Position=projectionMatrix*c;vC.a*=vK<7.5?smoothstep(.75,2.4,-c.z):vK>10.5?smoothstep(.8,1.8,-c.z):smoothstep(.35,.8,-c.z);return;}
 c.xy+=x*vQ.x*st+y*vQ.y*w;gl_Position=projectionMatrix*c;vC.a*=vK>2.5?smoothstep(.9,2.3,-c.z):1.;if(vK<1.5&&-c.z<1.9)gl_Position=vec4(2.,2.,2.,1.);}`;
const SPECK_F = COMMON_F + WETNESS + /* glsl */`
float wetAt(vec3 w){return wetness(w.xz);}
varying vec4 vC;varying vec2 vQ,vUp;varying vec3 vW;varying float vK;varying vec4 vE;uniform sampler2D uWater,uDust;
float thick(vec2 q,float cell){float c=floor(cell+.5);vec2 o=vec2(mod(c,8.),floor(c/8.));q=clamp(q*.5+.5,.012,.988);return texture2D(uWater,(o+vec2(q.x,1.-q.y))*vec2(.125,.25)).r;}
// the painted sheet: how light it is, how much of it is there. clouds left, stones right
vec2 paint(float n,float side){vec2 o=vec2(mod(n,4.),floor(n/4.+.01)),q=clamp(vQ*.5+.5,.01,.99);return texture2D(uDust,vec2((o.x+q.x)*.125+side*.5,(o.y+1.-q.y)*.25)).rg;}
void draw(){float r=length(vQ);
 if(vK>10.5){float h=thick(vQ,vE.x),n=vn(vQ*vec2(95.,150.)+vE.z*9.),a=smoothstep(.20+.45*vE.y,.40+.45*vE.y,h*(.18+1.25*n));if(a<.02)discard;gl_FragColor=vec4(vC.rgb*mix(.80,1.16,smoothstep(.25,.7,n))*mix(vec3(1.),uLight,.5),a*vC.a);return;}
 if(vK>9.5){float a=smoothstep(1.,.35,r);gl_FragColor=vec4(mix(vC.rgb,vec3(1.,.98,.86),smoothstep(.55,.10,r)*(1.-vE.y)*.9),a*vC.a);return;}
 if(vK>8.5){float a=1.-smoothstep(.7,1.,r);if(a<.02)discard;gl_FragColor=vec4(vC.rgb*mix(.72,1.10,smoothstep(-.6,.5,vQ.y+vQ.x*.3)),a*vC.a);return;}
 if(vK>7.5){vec2 t=paint(vE.x,1.);if(t.y<.05)discard;float sh=smoothstep(.22,.95,t.x);gl_FragColor=vec4(mix(vC.rgb*mix(vec3(.5),uShade,.5),vC.rgb*uLight*1.22,sh),t.y*vC.a);return;}
 // a cloud billows, tears open and is gone: the four rows of the sheet one after the other, and holes that eat into it from its thin places
 if(vK>6.5){float f=clamp(vE.y*3.1+.25*vE.w,0.,2.999),i=floor(f),m=smoothstep(.45,1.,f-i);vec2 t=mix(paint(vE.x+4.*i,0.),paint(vE.x+4.*(i+1.),0.),m);float n=vn(vQ*3.1+vE.z*5.+vE.x*3.)*.62+vn(vQ*8.3+vE.x*7.)*.38,cut=1.12*vE.y*vE.y,a=t.y*smoothstep(cut-.16,cut+.10,n+.12);if(a<.012)discard;
  float L=smoothstep(.52,.97,t.x+.06*(vQ.y-.2));vec3 dark=vC.rgb*mix(vec3(.82,.79,.80),uShade*1.4,.26*clamp(1.-3.5*(vC.r-vC.b),0.,1.)),c=mix(dark,vC.rgb*mix(vec3(1.),uLight,.5)*1.10,L);c+=.10*smoothstep(.93,1.,t.x);gl_FragColor=vec4(haze(min(c,vec3(1.)),vW),a*vC.a);return;}
 if(vK>5.5){float m=thick(vQ,vE.x);gl_FragColor=vec4(vC.rgb,m*vC.a);return;}
 if(vK>4.5){float a=vE.y,w=.10+.10*a,e=abs(r-(.94-w))/w,n=.75+.25*sin(atan(vQ.y,vQ.x)*5.+vE.z*7.);if(e>1.)discard;float u=(1.-e*e)*n,s=sign((.94-w)-r);gl_FragColor=vec4(mix(uShade*.55+uHaze*.25,vC.rgb,step(0.,s*(vQ.x*uSun.x+vQ.y*uSun.z)/r+.15)),u*vC.a*wetAt(vW));return;}
 if(vK>2.5){float e=.012,h=vK<3.5?thick(vQ,vE.x):mix(thick(vQ,vE.x),thick(vQ,min(vE.x+1.,15.)),vE.w),hx=vK<3.5?thick(vQ+vec2(e*2.,0.),vE.x):mix(thick(vQ+vec2(e*2.,0.),vE.x),thick(vQ+vec2(e*2.,0.),min(vE.x+1.,15.)),vE.w),hy=vK<3.5?thick(vQ+vec2(0.,e*2.),vE.x):mix(thick(vQ+vec2(0.,e*2.),vE.x),thick(vQ+vec2(0.,e*2.),min(vE.x+1.,15.)),vE.w);
  // the older, the thinner: thin places tear open first and only threads and drops are left
  float fr=vn(vQ*vec2(8.,17.)+vE.x*7.+vE.z)*.58+vn(vQ*vec2(27.,46.)+vE.x*3.)*.42;h*=mix(1.,.45+1.05*fr,smoothstep(.0,.35,vE.y)*.75+.25);float cut=.13+.62*vE.y*vE.y,w=max(fwidth(h),.03),a=smoothstep(cut-w,cut+w,h);if(a<.02)discard;vec2 g=vec2(h-hx,h-hy)*9.;vec3 n=normalize(vec3(g,1.));float up=clamp(dot(n.xy,vUp)*.8+.5,0.,1.),rim=1.-smoothstep(cut,cut+.24,h),core=smoothstep(.35,.95,h);
  vec3 c=mix(mix(uShade*.80+uHaze*.20,mix(uHaze,vec3(.90,.96,1.),.55)*1.04,up),vec3(1.),clamp(.10*core+.50*rim+.60*smoothstep(.62,.92,up),0.,1.));c=mix(c,c*uLight*1.05,.35);gl_FragColor=vec4(min(c,vec3(1.)),a*vC.a*clamp(.10+.34*rim*(.5+fr)+.62*smoothstep(.60,.95,up)*fr+.16*core,0.,.86));return;}
 if(vK>1.5){float koa=step(1.5,vE.w),plu=step(.5,vE.w)*(1.-koa);r=length(vec2(vQ.x,vQ.y*mix(1.1+.5*vQ.x,2.9,koa)));if(r>1.||(vQ.x>.72&&abs(vQ.y)<.16&&vE.w<.5))discard;gl_FragColor=vec4(mix(vC.rgb,vec3(1.,.78,.20),plu*smoothstep(.1,-.95,vQ.x+.3*abs(vQ.y)))*(vQ.y>0.?1.:.88),vC.a);return;}
 if(vK>.5){float n=vn(vQ*2.2+vC.a*5.+vW.xz);if(r+n*.55>.35+.85*vC.a)discard;gl_FragColor=vec4(vC.rgb*(vQ.y+n*.6>.15?1.:.84),.94);return;}
 // a drop: round, darker inside, a glint on the sunny side
 float a=1.-smoothstep(.72,1.,r);if(a<.02)discard;gl_FragColor=vec4(mix(vC.rgb*mix(vec3(.80,.90,1.),vec3(1.),smoothstep(.1,.8,r)),vec3(1.),smoothstep(.55,.1,length(vQ-vec2(.25,.30)))),vC.a*a*mix(.42,1.,smoothstep(.25,.9,r)+smoothstep(.45,.1,length(vQ-vec2(.25,.30)))));}
void main(){draw();gl_FragColor.rgb*=gl_FragColor.a;if(vK>9.5&&vK<10.5)gl_FragColor.a*=.80;}`;
// one thing that flies. there is a fixed number of them, used over and over: nothing is made or thrown away during a ride
class Speck {
  constructor() { this.clear(0); }
  clear(k) { this.k = k; this.x = this.y = this.z = this.vx = this.vy = this.vz = 0; this.t = 0; this.life = .6; this.g = 9; this.drag = .6; this.size = .02; this.grow = 0; this.a = .9; this.stretch = .02; this.cell = 0; this.rot = 0; this.spin = 0; this.c = PALE; this.o = null; this.ox = this.oy = this.oz = 0; this.aim = false; this.floor = undefined; this.lx = this.lz = this.fx = this.fz = 0; this.hop = 0; this.nx = this.nz = 0; this.fall = 0; this.w = 0; return this; }
  // stones hop on the road and roll out, clouds stay on top of it. y: how high the road is here, l: how it leans (metres up per metre along x and z)
  on(y, l, hop = 0) { this.floor = y; this.lx = l.x; this.lz = l.z; this.fx = this.x; this.fz = this.z; this.hop = hop; return this; }
}
const PALE = new THREE.Color(1, 1, 1);
export class Specks {
  constructor(max = stage.lite ? 900 : 2600) {
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.max = max; this.a = new Float32Array(max * 4); this.d = new Float32Array(max * 4); this.c = new Float32Array(max * 4); this.e = new Float32Array(max * 4);
    this.at = [['aAt', this.a], ['aDir', this.d], ['aCol', this.c], ['aEx', this.e]].map(([n, x]) => { const b = new THREE.InstancedBufferAttribute(x, 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }); g.instanceCount = 0; this.g = g; this.list = Array.from({ length: max }, () => new Speck()); this.n = 0; this.spare = new Speck();
    const map = n => { const u = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, get = k => new THREE.TextureLoader().load(PIC(n), t => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 2; u.value = t; }, undefined, () => { if (k) setTimeout(get, 1500, k - 1); }); u.value.needsUpdate = true; get(4); return u; };
    this.mesh = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: SPECK_V, fragmentShader: SPECK_F, uniforms: { uT: U.uTime, uGo: { value: this.go = new THREE.Vector3() }, uWater: map('water'), uDust: map('dust') } })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60;
  }
  // the next free one, of kind k at x, y, z. when all of them are in the air it goes nowhere
  take(k, x, y, z) { const p = this.n < this.max ? this.list[this.n++] : this.spare; p.clear(k); p.x = x; p.y = y; p.z = z; return this.last = p; }
  add(o) { return Object.assign(this.take(o.k || 0, o.x, o.y, o.z), o); }
  empty() { this.n = 0; } shift(d) { for (let i = 0; i < this.n; i++) { const p = this.list[i]; p.x += d.x; p.y += d.y; p.z += d.z; p.fx += d.x; p.fz += d.z; if (p.floor !== undefined) p.floor += d.y; } }
  step(dt) {
    const L = this.list, { a, d, c, e } = this; let n = 0;
    for (let i = 0; i < this.n; i++) {
      const p = L[i], k = p.k; p.t += dt; if (p.t > p.life) continue; const q = Math.exp(-p.drag * dt); p.vx *= q; p.vy = p.vy * q - p.g * dt; p.vz *= q; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt; if (p.fall) p.y += p.fall * Math.hypot(p.vx, p.vz) * dt;
      if (p.floor !== undefined) { const y = p.floor + (p.x - p.fx) * p.lx + (p.z - p.fz) * p.lz + (k === 8 ? p.size * .7 : 0); if (p.y < y) {
        if (k === 7) { p.y = y; if (p.vy < 0) p.vy = 0; } else if (p.hop > 0) { const s = p.vx * p.lx + p.vz * p.lz; p.y = y; p.hop--; p.vy = s + Math.abs(p.vy - s) * (.28 + .22 * Math.random()); const m = .45 + .3 * Math.random(); p.vx *= m; p.vz *= m; p.spin *= -.7; } else if (k === 8) { p.y = y; p.vy = p.vx * p.lx + p.vz * p.lz; p.vx *= Math.exp(-4 * dt); p.vz *= Math.exp(-4 * dt); p.spin *= Math.exp(-9 * dt); } else if (k < 1.5 || k > 8.5) continue; } }
      L[i] = L[n]; L[n] = p; const f = p.t / p.life, j = n * 4, u = 1 - f; n++;
      a[j] = p.x; a[j + 1] = p.y; a[j + 2] = p.z; a[j + 3] = p.size * (1 + p.grow * (k === 5 ? Math.sqrt(f) : k === 7 ? 1 - Math.exp(-3.2 * f) : f));
      if (k === 5) { d[j] = p.nx; d[j + 1] = 0; d[j + 2] = p.nz; } else if (p.o) { d[j] = p.o.x; d[j + 1] = p.o.y; d[j + 2] = p.o.z; } else if (p.aim) { d[j] = p.ox; d[j + 1] = p.oy; d[j + 2] = p.oz; } else { d[j] = p.vx * p.stretch; d[j + 1] = p.vy * p.stretch; d[j + 2] = p.vz * p.stretch; } d[j + 3] = k;
      c[j] = p.c.r; c[j + 1] = p.c.g; c[j + 2] = p.c.b; c[j + 3] = p.a * (k === 7 ? clamp(f * 14) * clamp(u * 2.2) : k === 6 ? clamp(f * 7) * u * u : k === 5 ? u * u : k === 4 ? clamp(u * 5) : k === 3 || k === 11 ? clamp(u * 4) : k > .5 ? clamp(u * 2.5) : 1);
      const r = k === 4 ? f * 15 : p.cell; e[j] = k === 4 ? Math.floor(r) : r; e[j + 1] = k === 4 ? f * .45 : f; e[j + 2] = p.rot; e[j + 3] = k === 4 ? r % 1 : k === 9 || k === 10 ? p.stretch : p.w; }
    this.n = n; this.g.instanceCount = n; for (const b of this.at) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
  }
}

// ---------- marks the wheels leave: one long strip for every wheel, written round and round. they fade by themselves
const LEN = 260, MARK_V = 'attribute vec4 aM,aC;varying vec4 vM,vC;varying vec3 vW;void main(){vM=aM;vC=aC;vW=position;gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));}';
const MARK_F = COMMON_F + `varying vec4 vM,vC;varying vec3 vW;uniform float uLast;void main(){float e=abs(vM.x),age=(uTime-vM.z)/uLast;if(age>1.||vM.w<.01)discard;float n=vn(vec2(vM.y*34.,vM.x*4.))*.5+vn(vec2(vM.y*7.,vM.x*9.+3.))*.5,dry=smoothstep(.10+.55*age,.62+.40*age,n+.42*vM.w);
 float core=1.-smoothstep(.50,.98,e+.3*(n-.5)),rim=smoothstep(.45,.75,e)*(1.-smoothstep(.75,1.,e));vec3 c=mix(vC.rgb,vC.rgb*mix(.55,1.30,step(0.,vM.x)),rim*vC.a);float a=core*dry*vM.w*(1.-age)*smoothstep(60.,30.,distance(vW,cameraPosition));gl_FragColor=vec4(haze(c,vW),a*.8);}`;
export class Marks {
  constructor(n = 4) {
    this.n = n; const g = this.g = new THREE.BufferGeometry(), v = n * LEN * 2, I = []; this.P = new Float32Array(v * 3); this.M = new Float32Array(v * 4); this.C = new Float32Array(v * 4); this.b = [['position', this.P, 3], ['aM', this.M, 4], ['aC', this.C, 4]].map(([k, x, s]) => { const b = new THREE.BufferAttribute(x, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
    for (let w = 0; w < n; w++) for (let i = 0; i < LEN; i++) { const a = (w * LEN + i) * 2, b = (w * LEN + (i + 1) % LEN) * 2; I.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(I); this.at = new Int32Array(n); this.x = new Float32Array(n * 4); this.run = new Float32Array(n);
    this.mesh = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3, vertexShader: MARK_V, fragmentShader: MARK_F, uniforms: { uLast: { value: 7 } } })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18;
  }
  clear() { this.M.fill(0); this.x.fill(0); this.b[1].needsUpdate = true; }
  shift(d) { for (let i = 0; i < this.P.length; i += 3) { this.P[i] += d.x; this.P[i + 1] += d.y; this.P[i + 2] += d.z; } this.b[0].needsUpdate = true; for (let i = 0; i < this.n; i++) { this.x[i * 4] += d.x; this.x[i * 4 + 1] += d.z; } }
  // wheel w rolls over x, y, z. k: how strong the mark is, half: half its width in metres, c: its colour, deep: 1 for a furrow with a bank on each side
  put(w, x, y, z, k, half, c, deep) {
    const X = this.x, q = w * 4, dx = x - X[q], dz = z - X[q + 1], l = Math.hypot(dx, dz), had = X[q + 3]; if (l > 3) { X[q] = x; X[q + 1] = z; X[q + 3] = 0; return; } if (k < .02 && had < .02 || l < .09) return;
    const nx = -dz / l * half, nz = dx / l * half; if (had < .02) this.edge(w, X[q], y, X[q + 1], nx, nz, 0, c, deep); this.run[w] += l; this.edge(w, x, y, z, nx, nz, k, c, deep); X[q] = x; X[q + 1] = z; X[q + 3] = k;
  }
  lift(w) { this.x[w * 4 + 3] = 0; }
  edge(w, x, y, z, nx, nz, k, c, deep) {
    const i = w * LEN + this.at[w], o = (w * LEN + (this.at[w] + 1) % LEN) * 2; this.at[w] = (this.at[w] + 1) % LEN; for (let e = 0; e < 2; e++) { const v = i * 2 + e, s = e ? 1 : -1; this.P[v * 3] = x + nx * s; this.P[v * 3 + 1] = y; this.P[v * 3 + 2] = z + nz * s; this.M[v * 4] = s; this.M[v * 4 + 1] = this.run[w]; this.M[v * 4 + 2] = U.uTime.value; this.M[v * 4 + 3] = k; this.C[v * 4] = c.r; this.C[v * 4 + 1] = c.g; this.C[v * 4 + 2] = c.b; this.C[v * 4 + 3] = deep; const u = o + e; this.P[u * 3] = this.P[v * 3]; this.P[u * 3 + 1] = y; this.P[u * 3 + 2] = this.P[v * 3 + 2]; this.M[u * 4 + 3] = 0; this.M[u * 4 + 2] = -99; }
    for (const b of this.b) b.needsUpdate = true;
  }
}
